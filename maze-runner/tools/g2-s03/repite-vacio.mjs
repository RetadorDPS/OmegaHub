/* G2 · Sector 3 · repite un caso de tools/g2-s03/test-vacio.mjs (CONTRATO §2, «cero vacío visible»).
   Uso: [SEED=1234] [SEQ=<ángulo base>] [ANG=<rad> NF=<pasos>] [NOOCC=1] [NOCUT=1] [OUT=ruta] node tools/g2-s03/repite-vacio.mjs X Y [DIR]
   Pinta el vacío de magenta, pone al corredor en (X, Y) y dibuja con la cámara de la Ciudadela. Con SEQ repite la secuencia de la
   prueba en ese sitio (8 direcciones de 5 pasos) y guarda el peor fotograma en <OUT>-peor.png. Escribe las casillas del suelo
   bajo los píxeles vacíos (CELDAS) y la captura en <OUT>.png. Servidor en 127.0.0.1:8010. */
import puppeteer from 'puppeteer-core';
const [X, Y, DIR] = process.argv.slice(2).map(Number), SEED = +(process.env.SEED || 1234), OUT = process.env.OUT || (await import('node:os')).tmpdir() + '/repite-vacio';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); await page.setBypassServiceWorker(true); await page.setViewport({ width: 960, height: 432 });
await page.goto(`http://127.0.0.1:${process.env.PORT || 8010}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate(() => { localStorage.clear(); document.getElementById('btnNewGame').click(); });
await new Promise((r) => setTimeout(r, 400));
await page.evaluate((s) => { window.__maze.ui.seedMode = 'manual'; document.getElementById('inpSeed').value = String(s); document.getElementById('btnStart').click(); }, SEED);
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 90000 });
await page.evaluate((a, b, c, d, e, f) => { window.__NOOCC = a; window.__NOCUT = b; window.__ANG = c; window.__NF = d; window.__SEQ = e; window.__WARM = f; }, !!process.env.NOOCC, !!process.env.NOCUT, process.env.ANG != null ? +process.env.ANG : null, +(process.env.NF || 4), process.env.SEQ != null ? +process.env.SEQ : null, +(process.env.WARM || 40));
const info = await page.evaluate(async (X, Y, DIR, mag) => {
  const g = window.__maze.game, R = g.renderer, w = g.world, L = w.g2s03, p = g.player;
  g.skipIntro(true); window.requestAnimationFrame = () => 0; g.cycleT = 70; g.updateCycle(0.01);
  R.setProfile('alto', { auto: false, adaptive: false }); R.adaptive = false;
  for (const o of g.grievers) { o.attackCd = 99; o.atk = null; }
  if (mag) { const MAG = new (R.scene.background.constructor)(1, 0, 1), rr = R.renderer, draw = rr.render.bind(rr); rr.render = (sc, cam) => { if (sc === R.scene) { sc.background = MAG; if (R.sky) R.sky.visible = false; } return draw(sc, cam); }; }
  const { aplicaAccion } = await import('/src/g2/s03/view/enlace.js'); const act = (a) => aplicaAccion(g.input, a);
  if (window.__NOOCC) R.occlusion = false; if (window.__NOCUT) { const G = R.g2; G._cuts = function () { this.cut.clear(); return this.cut; }; }
  p.x = X; p.y = Y; p.z = 0; p.floor = 0;
  const paso = () => { g.state = 'play'; p.health = p.maxHealth; g.update(1 / 30); R._dt = 1 / 30; R.render(g); };
  for (let i = 0; i < +(window.__WARM || 40); i++) paso();
  if (!isNaN(DIR)) { const ang = window.__ANG != null ? window.__ANG : DIR * Math.PI / 4; act({ id: 'move', phase: 'start', x: 0, y: 0 }); for (let i = 0; i < (window.__NF || 4); i++) { const s = ang - p.dir; act({ id: 'move', phase: 'move', x: Math.sin(s), y: Math.cos(s) }); paso(); } act({ id: 'move', phase: 'end', x: 0, y: 0 }); paso(); }
  const c = R.camera;
  let seq = null;
  if (window.__SEQ != null) {   // la secuencia de test-vacio en este sitio: 30 pasos, y 8 direcciones de 5 pasos volviendo al sitio
    const gl0 = R.renderer.getContext(), W0 = gl0.drawingBufferWidth, H0 = gl0.drawingBufferHeight, px0 = new Uint8Array(W0 * H0 * 4);
    const vac = () => { gl0.readPixels(0, 0, W0, H0, gl0.RGBA, gl0.UNSIGNED_BYTE, px0); let n = 0; for (let i = 0; i < px0.length; i += 4) if (px0[i] > 235 && px0[i + 1] < 25 && px0[i + 2] > 235) n++; return n / (W0 * H0); };
    const pon = () => { act({ id: 'move', phase: 'end', x: 0, y: 0 }); p.x = X; p.y = Y; p.z = 0; p.vz = 0; if (p.mv) { p.mv.st = 'ground'; p.mv.act = null; } };
    seq = { max: 0, log: [] }; const base = window.__SEQ;
    for (let d = 0; d < 8; d++) {
      for (let i = 0; i < 5; i++) { if (g.input.stickId !== 'g2') act({ id: 'move', phase: 'start', x: 0, y: 0 }); const sa = base + d * Math.PI / 4 - p.dir; act({ id: 'move', phase: 'move', x: Math.sin(sa), y: Math.cos(sa) }); paso();
        const v = vac(); if (v > seq.max) { seq.max = v; seq.png = R.renderer.domElement.toDataURL('image/png'); seq.en = { d, i, p: [p.x, p.y], cam: [c.position.x, c.position.y, c.position.z].map((q) => +q.toFixed(2)), pt: R.g2?._pt, pos: R.g2?._pos && [R.g2._pos.x, R.g2._pos.z], k: R.g2?.k }; }
        if (v > 0.0005) seq.log.push([d, i, +v.toFixed(4)]); }
      pon(); paso();
    }
  }
  const cx = Math.floor(p.x), cy = Math.floor(p.y), map = [];
  for (let y = cy - 8; y <= cy + 8; y++) { let row = ''; for (let x = cx - 14; x <= cx + 14; x++) row += x === cx && y === cy ? '@' : L.inBlock(x + 0.5, y + 0.5) ? (w.isBlocked(0, x, y) ? '#' : (L.zoneAt(x, y) || '?')[0]) : (w.isBlocked(0, x, y) ? 'X' : '.'); map.push(row); }
  const gl = R.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); let nm = 0; const celdas = {}; const V3 = c.position.constructor;
  for (let i = 0; i < px.length; i += 4) if (px[i] > 235 && px[i + 1] < 25 && px[i + 2] > 235) { nm++; if (nm % 3) continue; const q = i / 4, sx = q % W, sy = (q / W) | 0;
    const v = new V3((sx + 0.5) / W * 2 - 1, (sy + 0.5) / H * 2 - 1, 0.5).unproject(c), d = v.sub(c.position).normalize(); if (d.y >= 0) continue; const t = -c.position.y / d.y, gx = Math.floor(c.position.x + d.x * t), gy = Math.floor(c.position.z + d.z * t);
    const key = gx + ',' + gy; celdas[key] = (celdas[key] || 0) + 1; }
  const top = Object.entries(celdas).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => { const [x, y] = k.split(',').map(Number), i = y * w.W + x, bi = L.inBlock(x + .5, y + .5); return [k, n, bi ? 'B' : 'R1', w.grid[0][i], L.has?.(i) ? 'g2' : '', bi ? (L.zoneAt(x, y) || '-') : '', (w.wallH[0][i] || 54) / 16]; });
  return { seq: seq && { max: seq.max, en: seq.en, log: seq.log }, png: seq?.png, celdas: top, magenta: +(nm / (W * H)).toFixed(4), cortes: [...(R.g2?.cut || [])].slice(0, 12), camBlocked: w.isBlocked(0, Math.floor(c.position.x), Math.floor(c.position.z)), p: [p.x, p.y, p.z], zona: L.zoneAt(cx, cy), inBlock: L.inBlock(p.x, p.y), k: R.g2?.k, cam: [c.position.x, c.position.y, c.position.z].map((v) => +v.toFixed(1)), far: c.far, near: c.near, map, bloque: L.block || L.box || null };
}, X, Y, DIR, !process.env.NOMAG);
console.log("CELDAS " + JSON.stringify(info.celdas)); console.log(JSON.stringify(info, null, 0).replace(/"map":\[/, '\n').replace(/","/g, '\n'));
if (info.png) { const fs = await import('node:fs'); fs.writeFileSync(OUT + '-peor.png', Buffer.from(info.png.split(',')[1], 'base64')); delete info.png; console.log('SEQ ' + JSON.stringify(info.seq)); }
await page.screenshot({ path: OUT + '.png' });
await browser.close();
