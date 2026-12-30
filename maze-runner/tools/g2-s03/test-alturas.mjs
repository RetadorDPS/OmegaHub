/* G2 · Sector 3 · alturas en la partida real (CONTRATO §2): escaleras peldaño a peldaño (subir y bajar),
   puente por arriba y por debajo, salto, y golpes entre alturas (flechas desde un adarve, escupitajos que pasan por
   debajo, abanico del Guardián). Se anda con los mandos de la Ciudadela (src/g2/s03/view/enlace.js).
   Uso: servidor en :PORT (8010) y node tools/g2-s03/test-alturas.mjs [semilla] */
import puppeteer from 'puppeteer-core';
const PORT = process.env.PORT || 8010, SEED = +(process.argv[2] || 1234);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const page = await browser.newPage();
await page.setBypassServiceWorker(true); await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 800, height: 360 });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://127.0.0.1:${PORT}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'iria'); document.getElementById('btnNewGame').click(); });
await new Promise((r) => setTimeout(r, 400));
await page.evaluate((s) => { window.__maze.ui.seedMode = 'manual'; document.getElementById('inpSeed').value = String(s); document.getElementById('btnStart').click(); }, SEED);
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 90000 });
const r = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, out = {};
  g.skipIntro(true); window.requestAnimationFrame = () => 0; g.cycleT = 60; g.updateCycle(0.01);
  const { aplicaAccion } = await import('/src/g2/s03/view/enlace.js');
  const E = await import('/src/entities.js');
  const act = (a) => aplicaAccion(g.input, a);
  for (const o of g.grievers) if (!o.g2boss) { o.atk = null; o.sleep?.(); }
  // en los recorridos se mide la geometría: las criaturas no atacan (un golpe empuja al corredor y falsea el paso)
  let calma = true;
  { const dp = g.damagePlayer.bind(g); out.golpes = []; g.damagePlayer = (...a) => { if (out.golpes.length < 6) out.golpes.push([Math.round(a[0]), a[4] && typeof a[4] === 'object' ? (a[4].cid || a[4].kind || a[4].id || 'obj') : String(a[4]), +p.x.toFixed(1), +p.y.toFixed(1), new Error().stack.split('\n').slice(2, 4).map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '')).join(' < ')]); return dp(...a); }; }
  const step = (n, each) => { for (let i = 0; i < n; i++) { g.state = 'play'; p.health = p.maxHealth; p.stamina = p.maxStamina || 100; if (calma) for (const o of g.grievers) { o.attackCd = Math.max(o.attackCd || 0, 3); o.atk = null; } each?.(i); g.update(1 / 30); } };
  // joystick hacia un rumbo del mundo (sin dibujar, la cámara es la de siempre y el joystick va respecto a p.dir)
  const andar = (ang, push = 0.55) => { p.dir = p.inRef = p._dirSeen = ang; if (g.input.stickId !== 'g2') act({ id: 'move', phase: 'start', x: 0, y: 0 }); act({ id: 'move', phase: 'move', x: 0, y: push }); };
  const para = () => act({ id: 'move', phase: 'end', x: 0, y: 0 });
  const pon = (x, y, z = 0) => { p.floor = 0; p.x = x; p.y = y; p.z = z; p.vz = 0; if (p.mv) { p.mv.st = 'ground'; p.mv.act = null; } p.atk = null; p.dodge = null; step(4); };
  const ANG = { e: 0, s: Math.PI / 2, w: Math.PI, n: -Math.PI / 2 };
  // ---- nada encima de los peldaños ni de los tableros: estatuas, cajas o muebles de la vista que estorben
  out.estorbos = [];
  for (const q of [...L.stairs.map((s) => ({ ...s, k: 'escalera' })), ...L.bridges.map((b) => ({ ...b, k: 'puente' }))])
    for (let y = q.y0 + 0.15; y < q.y1; y += 0.3) for (let x = q.x0 + 0.15; x < q.x1; x += 0.3) {
      const z = q.k === 'puente' ? q.h : w.pk.groundAt(0, x, y, 9), o = L.obsHit(x, y, 0.05, z + 0.1);
      if (o && !out.estorbos.some((e) => e.obs === o.id && e.en === q.id)) out.estorbos.push({ en: q.id, obs: o.id, x: +x.toFixed(1), y: +y.toFixed(1) });
    }
  // ---- escaleras: de un lado al otro, z peldaño a peldaño, y de vuelta
  out.stairs = [];
  for (const s of L.stairs) {
    const a = ANG[s.dir], cx = (s.x0 + s.x1) / 2, cy = (s.y0 + s.y1) / 2, half = (s.dir === 'e' || s.dir === 'w' ? s.x1 - s.x0 : s.y1 - s.y0) / 2;
    const bx = cx - Math.cos(a) * (half + 1.2), by = cy - Math.sin(a) * (half + 1.2);
    pon(bx, by); const z0 = p.z || 0; let zMax = 0, salto = 0, prev = p.z || 0, niveles = new Set();
    for (let i = 0; i < 320 && (p.z || 0) < s.top - 0.05; i++) { andar(a); step(1); const z = p.z || 0; salto = Math.max(salto, z - prev); prev = z; zMax = Math.max(zMax, z); if (z > 0.05) niveles.add(Math.round(z / s.rise)); }
    step(10, () => andar(a)); para(); step(6);
    const arriba = p.z || 0, zArriba = arriba;
    // bajar: media vuelta
    let bajo = 0, prevB = p.z || 0, caida = 0;
    for (let i = 0; i < 320 && (p.z || 0) > 0.05; i++) { andar(a + Math.PI); step(1); const z = p.z || 0; caida = Math.max(caida, prevB - z); prevB = z; bajo = z; }
    para(); step(6);
    out.stairs.push({ id: s.id, dir: s.dir, n: s.n, z0: +z0.toFixed(2), arriba: +zArriba.toFixed(2), top: s.top, saltoMax: +salto.toFixed(2), niveles: niveles.size, abajo: +(p.z || 0).toFixed(2), caidaMax: +caida.toFixed(2) });
  }
  // ---- puente: por debajo a ras de suelo y por arriba a su altura
  out.bridges = [];
  for (const b of L.bridges) {
    const alongX = b.axis !== 'v', cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    // por debajo: cruzar perpendicular al eje del puente, por el centro
    const aU = alongX ? Math.PI / 2 : 0, span = alongX ? (b.y1 - b.y0) : (b.x1 - b.x0);
    // por donde no haya pilar: se busca a lo largo del eje un tramo libre bajo el tablero
    const len0 = alongX ? (b.x1 - b.x0) : (b.y1 - b.y0); let qx = cx, qy = cy;
    for (const t of [0, 2, -2, 4, -4, 6, -6, 8, -8, 10, -10]) { if (Math.abs(t) > len0 / 2 - 1) continue; const x = cx + (alongX ? t : 0), y = cy + (alongX ? 0 : t);
      let libre = true; for (let d = -(span / 2 + 1.5); d <= span / 2 + 1.5; d += 0.5) if (w.circleBlocked(0, x + Math.cos(aU) * d, y + Math.sin(aU) * d, 0.35)) { libre = false; break; }
      if (libre) { qx = x; qy = y; break; } }
    const sU = L.safeSpot(qx - Math.cos(aU) * (span / 2 + 2.5), qy - Math.sin(aU) * (span / 2 + 2.5), null);
    let under = null;
    // la prueba mide la geometría: las criaturas que pasten debajo (un jabalí, por ejemplo) se apartan
    for (const o of g.grievers) if (!o.g2boss && Math.hypot(o.x - qx, o.y - qy) < 12) o.x += 5000;
    if (sU) { pon(sU.x, sU.y); let zM = 0; const d0 = Math.hypot(p.x - cx, p.y - cy); const tr = []; for (let i = 0; i < 120; i++) { andar(aU); const x0 = p.x, y0 = p.y; step(1); zM = Math.max(zM, p.z || 0); if (Math.hypot(p.x - x0, p.y - y0) > 0.15 && tr.length < 12) tr.push([i, +x0.toFixed(2), +p.x.toFixed(2), +p.y.toFixed(2), JSON.stringify(p.dodge || null).slice(0, 80), p.mv?.st, p.mv?.act?.kind || p.mv?.act || '', p.hide || p.hidden || '', p.crouch, p.sprint || g.input.sprint || '', g.input.moveX?.toFixed(2), g.input.moveY?.toFixed(2)]); } para(); step(4); under = { tr, cruza: ((p.x - qx) * Math.cos(aU) + (p.y - qy) * Math.sin(aU)) > 0.5, zMax: +zM.toFixed(2), d0: +d0.toFixed(1) }; }
    // por arriba: sobre el tablero, a lo largo del eje
    const aO = alongX ? 0 : Math.PI / 2, len = alongX ? (b.x1 - b.x0) : (b.y1 - b.y0);
    pon(cx - Math.cos(aO) * (len / 2 - 0.8), cy - Math.sin(aO) * (len / 2 - 0.8), b.h + 0.02); step(8);
    let zMin = 9, recorre = 0; const x0 = p.x, y0 = p.y;
    for (let i = 0; i < 600 && Math.hypot(p.x - x0, p.y - y0) < len - 2; i++) { andar(aO, 0.55); step(1); zMin = Math.min(zMin, p.z || 0); }
    para(); step(4); recorre = Math.hypot(p.x - x0, p.y - y0);
    out.bridges.push({ id: b.id, h: b.h, under, over: { zMin: +zMin.toFixed(2), recorre: +recorre.toFixed(1), len } });
  }
  // ---- salto en el suelo
  const sp = L.safeSpot(L.anchors.find((q) => q.id === 'plaza.centro').x + 10, L.anchors.find((q) => q.id === 'plaza.centro').y, 'plaza');
  pon(sp.x, sp.y); let zJ = 0; g.input.press.jump = true; for (let i = 0; i < 45; i++) { step(1); zJ = Math.max(zJ, p.z || 0); }
  out.salto = { zMax: +zJ.toFixed(2), final: +(p.z || 0).toFixed(2) };
  // ---- golpes entre alturas: desde el tablero del primer puente
  const B = L.bridges[0];
  if (B) {
    const cx = (B.x0 + B.x1) / 2, cy = (B.y0 + B.y1) / 2; pon(cx, cy, B.h + 0.02); step(10);
    out.zArquero = +(p.z || 0).toFixed(2);
    // flecha: sale a la altura del arquero
    if (!p.weapons.includes('bow')) p.weapons.push('bow'); p.weapon = 'bow'; p.arrows = 20; p.arrowType = 'flecha_comun'; g.syncGear(true);
    const L0 = g.combat.launch(1); out.flechaH = +L0.h.toFixed(2);
    // escupitajo a ras de suelo que pasa justo por debajo: no toca
    // a lo largo del tablero (ax, ay) y de través, por la calle de debajo (bx, by)
    const ax = B.axis !== 'v' ? 1 : 0, ay = 1 - ax, bx = ay, by = ax;
    const h0 = p.health; const s1 = new E.Spit(p.x - bx * 3, p.y - by * 3, 1.0, 0, bx * 15, by * 15, 0, 20); g.spits.push(s1);
    let dmgBajo = 0, cerca = 9; for (let i = 0; i < 12; i++) { g.state = 'play'; const hb = p.health; g.update(1 / 30); if (!s1.dead) cerca = Math.min(cerca, Math.hypot(s1.x - p.x, s1.y - p.y)); dmgBajo += Math.max(0, hb - p.health); p.health = p.maxHealth; }
    // escupitajo a su altura: sí toca
    const s2 = new E.Spit(p.x - ax * 3, p.y - ay * 3, (p.z || 0) + 1.0, 0, ax * 15, ay * 15, 0, 20); g.spits.push(s2);
    let dmgAlto = 0; for (let i = 0; i < 12; i++) { g.state = 'play'; const hb = p.health; g.update(1 / 30); dmgAlto += Math.max(0, hb - p.health); p.health = p.maxHealth; }
    out.escupe = { bajo: Math.round(dmgBajo), alto: Math.round(dmgAlto), cerca: +cerca.toFixed(2) }; void h0;
    p.weapon = 'machete'; g.syncGear(true);
  }
  para();
  return out;
});
console.log(JSON.stringify(r));
ok(!r.estorbos.length, `${SEED}: ningún obstáculo encima de escaleras ni puentes ${JSON.stringify(r.estorbos.slice(0, 4))}`);
for (const s of r.stairs) ok(s.arriba >= s.top - 0.15 && s.saltoMax <= 0.5 && s.niveles >= Math.min(6, s.n - 2) && s.abajo < 0.1 && s.caidaMax <= 0.5,
  `${SEED}: escalera ${s.id} (${s.dir}, ${s.n} peldaños): sube peldaño a peldaño hasta ${s.arriba} m (tramo máx. ${s.saltoMax}), ${s.niveles} alturas, y baja a ${s.abajo} m (tramo máx. ${s.caidaMax})`);
ok(r.stairs.length > 0, `${SEED}: hay escaleras que probar (${r.stairs.length})`);
for (const b of r.bridges) {
  ok(b.under && b.under.cruza && b.under.zMax < 0.3, `${SEED}: puente ${b.id}: por debajo se cruza a ras de suelo (${JSON.stringify(b.under)})`);
  ok(b.over.zMin >= b.h - 0.15 && b.over.recorre >= b.over.len - 2.2, `${SEED}: puente ${b.id}: por arriba se recorre ${b.over.recorre} de ${b.over.len} m sin caer (z mín. ${b.over.zMin} de ${b.h})`);
}
ok(r.bridges.length > 0, `${SEED}: hay puentes que probar (${r.bridges.length})`);
ok(r.salto.zMax > 0.3 && r.salto.final < 0.05, `${SEED}: el salto sube ${r.salto.zMax} m y vuelve al suelo`);
if (r.zArquero != null) {
  ok(r.flechaH > r.zArquero + 1, `${SEED}: desde el puente (z ${r.zArquero}) la flecha sale a ${r.flechaH} m, a la altura del arquero`);
  ok(r.escupe.cerca < 0.75 && r.escupe.bajo === 0 && r.escupe.alto > 0, `${SEED}: un escupitajo que pasa por debajo del puente (a ${r.escupe.cerca} m en planta) no toca (${r.escupe.bajo}); a su altura sí (${r.escupe.alto})`);
}
ok(!errors.length, `${SEED}: sin errores de página ${errors.slice(0, 2).join(' | ')}`);
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nOK todas');
process.exit(fails ? 1 : 0);
