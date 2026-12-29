/* G2 · Sector 3 · prueba de juego en el navegador (bucle real game.update + render):
   cámara diagonal al entrar, joystick relativo a la pantalla, sin giro al invertir, mezcla al salir,
   recortes, el refugio no se ve desde fuera, las rejas abren y cierran la rejilla de verdad.
   Uso: servidor en :PORT (8010) y node tools/g2-s03/test-juego.mjs [semilla] */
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
await page.goto(`http://127.0.0.1:${PORT}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'mateo'); });
await page.evaluate(() => document.getElementById('btnNewGame').click());
await new Promise((r) => setTimeout(r, 400));
await page.evaluate((seed) => { window.__maze.ui.seedMode = 'manual'; document.getElementById('inpSeed').value = String(seed); document.getElementById('btnStart').click(); }, SEED);
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 90000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1e6; for (const o of g.grievers) o.sleep?.(); window.requestAnimationFrame = () => 0; });

let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const res = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, R = g.renderer, inp = g.input;
  const out = {};
  const step = (n, mx = 0, my = 0) => { for (let i = 0; i < n; i++) { inp.keys.clear(); inp.stickId = mx || my ? 'prueba' : null; inp.stickPush = 0.75; inp.moveX = mx; inp.moveY = my; g.state = 'play'; g.time += 0; g.update(1 / 30); R._lastT = performance.now() - 33; R.render(g, 1 / 30); } inp.moveX = 0; inp.moveY = 0; inp.stickId = null; };
  out.g2 = !!L && !!R.g2;
  // punto amplio de la avenida
  const V = L.valid.filter((i) => L.zoneAt(i % w.W, (i / w.W) | 0) === 'avenida');
  let best = null; for (const i of V) { const x = (i % w.W) + 0.5, y = ((i / w.W) | 0) + 0.5; let f = 0; for (let d = 1; d < 6; d++) for (const [a, b] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) if (!w.circleBlocked(0, x + a * d * 0.7, y + b * d * 0.7, 0.5)) f++; if (!best || f > best.f) best = { x, y, f }; if (f >= 20) break; }
  p.floor = 0; p.x = best.x; p.y = best.y; p.z = 0; p.dir = p.body = 0; R._camPos = null;
  step(60);
  out.k = R.g2.k; out.camFree = !!p.camFree; out.dir = p.dir;
  const move = (mx, my, n = 20) => { const x0 = p.x, y0 = p.y; step(n, mx, my); return { dx: p.x - x0, dy: p.y - y0 }; };
  out.up = move(0, -1); p.x = best.x; p.y = best.y; step(4);
  out.right = move(1, 0); p.x = best.x; p.y = best.y; step(4);
  // invertir: arriba y luego abajo sin soltar; la cámara no gira
  move(0, -1, 10); const az0 = R.camera.rotation.y; const back = move(0, 1, 20); out.back = back; out.camTurn = Math.abs(R.camera.rotation.y - az0);
  // salir del bloque: la cámara vuelve a la de siempre
  const c = L.comps.find((q) => q.kind === 'puerta') || null;
  out.outPt = null;
  for (let r = 1; r < 30 && !out.outPt; r++) for (let a = 0; a < 16; a++) { const x = L.x0 - r + 0.5, y = L.y0 + L.h / 2 + (a - 8) * 2; if (!w.circleBlocked(0, x, y, 0.5) && !L.inBlock(Math.floor(x), Math.floor(y))) { out.outPt = { x, y }; break; } }
  if (out.outPt) { p.x = out.outPt.x; p.y = out.outPt.y; step(60); out.kOut = R.g2.k; out.camFreeOut = !!p.camFree; }
  void c;
  // recortes: bajo un tablero de soportal se recorta su grupo
  const arc = L.arcades.find((t) => (t.x1 - t.x0) >= 3 && (t.y1 - t.y0) >= 3);
  if (arc) { p.x = (arc.x0 + arc.x1) / 2; p.y = (arc.y0 + arc.y1) / 2; p.z = 0; step(40); out.cutsUnder = R.g2.lastFrame.cutIds.length; }
  // refugio: desde fuera, pegado al muro, no se abre
  const fire = L.anchors.find((a) => a.kind === 'fire');
  const sh = R.g2.V.groups.find((G) => G.refuge);
  if (sh) { let q = null; for (let d = 1; d < 12 && !q; d++) for (const [x, y] of [[sh.x1 + d, (sh.y0 + sh.y1) / 2], [sh.x0 - d, (sh.y0 + sh.y1) / 2], [(sh.x0 + sh.x1) / 2, sh.y1 + d], [(sh.x0 + sh.x1) / 2, sh.y0 - d]]) if (!w.circleBlocked(0, x, y, 0.5) && L.inBlock(Math.floor(x), Math.floor(y)) && L.zoneAt(Math.floor(x), Math.floor(y)) !== 'refugio') { q = { x, y }; break; }
    if (q) { p.x = q.x; p.y = q.y; step(30); const shel = new Set([...(R.g2.cuttables || [])].filter(([, h]) => h.piece?.zone === 'shelter').map(([id]) => id)); out.shelterPieces = shel.size;
      out.refugeCutOutside = R.g2.lastFrame.cutIds.includes(sh.id) || R.g2.lastFrame.cutIds.some((id) => shel.has(id)); out.secretsShown = R.g2.lastFrame.visibleIds.length; } }
  void fire;
  // rejas: cerrar la del sur de la plaza bloquea la rejilla; abrirla la libera
  const gs = L.gates.find((t) => t.id === 'plaza.sur'), i0 = gs.cells[(gs.cells.length / 2) | 0];
  const x = i0 % w.W, y = (i0 / w.W) | 0;   // isBlocked va por celdas enteras
  out.gateOpen0 = !w.isBlocked(0, x, y); L.setGate('plaza.sur', false); out.gateClosed = w.isBlocked(0, x, y); L.setGate('plaza.sur', true); out.gateOpen1 = !w.isBlocked(0, x, y);
  out.view = R.g2.view.stats();
  return out;
});
console.log(JSON.stringify(res));
ok(res.g2, 'la Ciudadela y su vista existen en la partida normal');
ok(res.k > 0.95 && res.camFree, `dentro: cámara diagonal (k=${res.k?.toFixed(2)}) y joystick relativo a la pantalla`);
const ang = (v) => Math.atan2(v.dy, v.dx) * 180 / Math.PI;
ok(Math.hypot(res.up.dx, res.up.dy) > 1 && Math.abs(ang(res.up) - -45) < 25, `joystick arriba → noreste de la pantalla (${ang(res.up).toFixed(0)}°, ${Math.hypot(res.up.dx, res.up.dy).toFixed(1)} m)`);
ok(Math.hypot(res.right.dx, res.right.dy) > 1 && Math.abs(ang(res.right) - 45) < 25, `joystick derecha → sureste (${ang(res.right).toFixed(0)}°)`);
ok(Math.abs(Math.abs(ang(res.back)) - 135) < 30 || Math.abs(ang(res.back) - 135) < 30, `invertir → suroeste (${ang(res.back).toFixed(0)}°) sin girar la cámara (${res.camTurn.toFixed(3)} rad)`);
ok(res.camTurn < 0.01, 'la cámara no gira al invertir el rumbo');
ok(res.outPt && res.kOut < 0.05 && !res.camFreeOut, `fuera del bloque vuelve la cámara de siempre (k=${res.kOut?.toFixed(2)})`);
ok(res.cutsUnder >= 1, `bajo un soportal se recorta lo que tapa (${res.cutsUnder})`);
ok(res.refugeCutOutside === false && res.secretsShown === 0 && res.shelterPieces > 0, `el refugio no se abre ni enseña sus secretos desde fuera (${res.shelterPieces} piezas suyas, ninguna recortada)`);
ok(res.gateOpen0 && res.gateClosed && res.gateOpen1, 'la reja sur de la plaza abre y cierra la rejilla de verdad');
ok(errors.length === 0, `sin errores de página (${errors.length})${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
console.log(fails ? `${fails} FALLOS` : 'OK todas');
process.exit(fails ? 1 : 0);
