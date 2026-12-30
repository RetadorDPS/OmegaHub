/* G2 · Sector 3 · «cero vacío visible» y sonido de los pasos (CONTRATO §2), en la PARTIDA REAL con la cámara diagonal.
   Junto a los muros de cada zona (y encima de los puentes) el corredor empuja el joystick hacia las 8 direcciones,
   pegado al muro, mientras el juego dibuja. El fondo de la escena se pinta de magenta y se oculta el cielo: con la
   cámara mirando 50° hacia abajo, todo píxel magenta es un agujero por el que se ve el vacío. Se cuentan.
   Además: superficie de los pasos en el jardín (agua), en la plaza (piedra) y sobre un puente (madera).
   Uso: servidor en :PORT (8010) y node tools/g2-s03/test-vacio.mjs [semilla] */
import puppeteer from 'puppeteer-core';
const PORT = process.env.PORT || 8010, SEED = +(process.argv[2] || 1234), N = +(process.env.N || 5);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const page = await browser.newPage();
await page.setBypassServiceWorker(true); await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 960, height: 432 });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.text().startsWith('sitio')) console.log(m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/index.html?x=${Date.now()}&pr=${process.env.PR || 0.15}&zonas=${process.env.ZONAS || ''}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'mateo'); document.getElementById('btnNewGame').click(); });
await new Promise((r) => setTimeout(r, 400));
await page.evaluate((s) => { window.__maze.ui.seedMode = 'manual'; document.getElementById('inpSeed').value = String(s); document.getElementById('btnStart').click(); }, SEED);
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 90000 });
const r = await page.evaluate(async (N) => {
  const g = window.__maze.game, R = g.renderer, w = g.world, L = w.g2s03, p = g.player, out = { zonas: {}, peor: null, sitios: 0, fotogramas: 0 };
  g.skipIntro(true); window.requestAnimationFrame = () => 0; g.cycleT = 70; g.updateCycle(0.01);
  R.setProfile('alto', { auto: false, adaptive: false }); R.adaptive = false; R.dynScale = 1;
  R.renderer.setPixelRatio(+(new URLSearchParams(location.search).get('pr') || 0.15)); R.renderer.setPixelRatio = () => {}; R.renderer.setSize(innerWidth, innerHeight, false);
  const { aplicaAccion } = await import('/src/g2/s03/view/enlace.js');
  const { surfaceAt } = await import('/src/audio.js');
  const act = (a) => aplicaAccion(g.input, a);
  for (const o of g.grievers) { o.attackCd = 99; o.atk = null; }
  // el vacío se pinta de magenta y el cielo se oculta justo antes de dibujar la escena del juego
  const MAG = new (R.scene.background.constructor)(1, 0, 1), rr = R.renderer, draw = rr.render.bind(rr);
  rr.render = (sc, cam) => { if (sc === R.scene) { sc.background = MAG; if (R.sky) R.sky.visible = false; } return draw(sc, cam); };
  const gl = rr.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4);
  const vacio = () => { gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 235 && px[i + 1] < 25 && px[i + 2] > 235) n++; return n / (W * H); };
  const paso = () => { g.state = 'play'; p.health = p.maxHealth; g.update(1 / 30); R._dt = 1 / 30; R.render(g); out.fotogramas++; };
  const stick = (ang) => { if (g.input.stickId !== 'g2') act({ id: 'move', phase: 'start', x: 0, y: 0 }); const s = ang - p.dir; act({ id: 'move', phase: 'move', x: Math.sin(s), y: Math.cos(s) }); };
  const suelta = () => act({ id: 'move', phase: 'end', x: 0, y: 0 });
  const pon = (x, y, z = 0) => { suelta(); p.floor = 0; p.x = x; p.y = y; p.z = z; p.vz = 0; if (p.mv) { p.mv.st = 'ground'; p.mv.act = null; } p.atk = null; p.dodge = null; };
  // sitios: casillas libres de cada zona con un muro o pieza sólida al lado (semilla fija, reparto por la zona)
  let s = 77; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const B = L.box || L.bounds || null;
  const cells = []; for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) if (L.inBlock(x + 0.5, y + 0.5)) cells.push([x, y]);
  const porZona = {};
  for (let k = 0; k < 60000; k++) {
    const [cx, cy] = cells[Math.floor(rnd() * cells.length)], x = cx + 0.5, y = cy + 0.5, z = L.zoneAt(cx, cy) || 'ruinas';
    if ((porZona[z] || []).length >= N) continue;
    if (w.circleBlocked(0, x, y, 0.36)) continue;
    let pared = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (w.circleBlocked(0, x + dx * 0.9, y + dy * 0.9, 0.36)) { pared = [dx, dy]; break; }
    if (!pared) continue;
    if ((porZona[z] || []).some((q) => Math.hypot(q.x - x, q.y - y) < 12)) continue;
    (porZona[z] || (porZona[z] = [])).push({ x, y, pared, z: 0 });
  }
  const soloZ = (new URLSearchParams(location.search).get('zonas') || '').split(',').filter(Boolean);
  const sitios = Object.entries(porZona).filter(([z]) => !soloZ.length || soloZ.includes(z)).flatMap(([, v]) => v);
  if (!soloZ.length || soloZ.includes('puente')) for (const b of L.bridges || []) sitios.push({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: b.h + 0.02, pared: b.axis === 'v' ? [1, 0] : [0, 1], puente: b.id });
  for (const st of sitios) {
    pon(st.x, st.y, st.z); for (let i = 0; i < 30; i++) paso();   // la cámara llega
    const zona = st.puente ? 'puente' : (L.zoneAt(Math.floor(st.x), Math.floor(st.y)) || 'ruinas'), Z = out.zonas[zona] || (out.zonas[zona] = { sitios: 0, fotogramas: 0, conVacio: 0, max: 0 });
    Z.sitios++; out.sitios++; console.log('sitio', out.sitios, '/', sitios.length, zona, Math.round(performance.now() / 1000) + ' s');
    const base = Math.atan2(st.pared[1], st.pared[0]);
    for (let d = 0; d < 8; d++) {
      for (let i = 0; i < 5; i++) {
        stick(base + d * Math.PI / 4); paso();
        if (i < 2) continue;
        const v = vacio(); Z.fotogramas++;
        if (v > 0.0005) { Z.conVacio++; if (!out.peor || v > out.peor.v) out.peor = { v: +v.toFixed(4), zona, x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +(p.z || 0).toFixed(1), dir: d }; }
        if (v > (Z.max || 0)) Z.peor = { v: +v.toFixed(4), sitio: [st.x, st.y, st.z], ang: +(base + d * Math.PI / 4).toFixed(4), i, en: [+p.x.toFixed(2), +p.y.toFixed(2)], cam: [+R.camera.position.x.toFixed(1), +R.camera.position.y.toFixed(1), +R.camera.position.z.toFixed(1)] };
        Z.max = Math.max(Z.max, +v.toFixed(4));
      }
      // vuelve al sitio para la dirección siguiente (pegado al muro)
      pon(st.x, st.y, st.z); paso();
    }
  }
  suelta();
  // sonido de los pasos
  const A = (id) => L.anchors.find((a) => a.id === id);
  const sv = A('jardin.vado'), sp = A('plaza.centro');
  pon(sv.x, sv.y); paso(); out.sonAgua = surfaceAt(g, sv.x, sv.y, 0);
  const pl = L.safeSpot(sp.x + 6, sp.y, 'plaza') || sp; pon(pl.x, pl.y); paso(); out.sonPlaza = surfaceAt(g, pl.x, pl.y, 0);
  const b0 = (L.bridges || [])[0];
  if (b0) { const bx = (b0.x0 + b0.x1) / 2, by = (b0.y0 + b0.y1) / 2; pon(bx, by, b0.h + 0.02); paso(); out.sonPuente = surfaceAt(g, bx, by, 0); out.zPuente = +(p.z || 0).toFixed(2); pon(bx, by, 0); paso(); out.sonBajoPuente = surfaceAt(g, bx, by, 0); }
  out.dentro = R.g2?.k;
  void B;
  return out;
}, N);
console.log(JSON.stringify(r));
for (const [z, Z] of Object.entries(r.zonas)) ok(Z.conVacio === 0, `${SEED}: ${z}: ${Z.sitios} sitios pegados al muro, ${Z.fotogramas} fotogramas con el joystick en 8 direcciones: ${Z.conVacio} con vacío visible (máx. ${(Z.max * 100).toFixed(2)} % de la pantalla)${Z.conVacio ? ' peor ' + JSON.stringify(Z.peor) : ''}`);
ok(r.sitios >= 20, `${SEED}: ${r.sitios} sitios probados (cámara de la Ciudadela k=${r.dentro})`);
if (r.peor) console.log('peor:', JSON.stringify(r.peor));
ok(r.sonAgua === 'water', `${SEED}: los pasos en el vado del jardín suenan a agua (${r.sonAgua})`);
ok(r.sonPlaza === 'stone' || r.sonPlaza === 'dirt', `${SEED}: los pasos en la plaza suenan a piedra o alfombra (${r.sonPlaza})`);
if (r.sonPuente !== undefined) {
  ok(r.sonPuente === 'wood', `${SEED}: sobre el puente (z ${r.zPuente}) suenan tablas (${r.sonPuente})`);
  ok(r.sonBajoPuente !== 'wood', `${SEED}: debajo del puente no suenan tablas (${r.sonBajoPuente})`);
}
ok(!errors.length, `${SEED}: sin errores de página ${errors.slice(0, 2).join(' | ')}`);
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nOK todas');
process.exit(fails ? 1 : 0);
