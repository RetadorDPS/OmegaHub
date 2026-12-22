/* M14 §4 · Subir y bajar escaleras de verdad (en la partida, con la física y el render del juego).
   Para una escalera de casa y una escalinata: se camina del pie a lo alto y de vuelta, fotograma a fotograma, y se mide
     · el cuerpo: el mayor salto vertical entre dos fotogramas (antes, contrahuellas de 0,4 en ~50 ms);
     · los pies: la holgura del pie más bajo sobre SU peldaño (pie dentro del peldaño = negativa; flotando = grande),
       comparada con la del mismo actor en suelo llano;
     · la física: contrahuella máxima que sube el jugador (medio peldaño: 0,2) y que llega arriba sin saltar.
   Capturas desde la cámara del juego y de lado (cámara fija) en docs/m14/escaleras/.
   Uso: servidor en :8010 (o PORT) y  node tools/test-m14-escaleras.mjs */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = process.env.PORT || 8010;
const OUT = process.env.OUT || 'docs/m14/escaleras';
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let bad = 0, okN = 0;
const ok = (c, m, d) => { console.log(`  ${c ? '✓' : '✗'} ${m}`, d === undefined ? '' : JSON.stringify(d)); c ? okN++ : bad++; };

await page.goto(`http://127.0.0.1:${PORT}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate((pj) => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', pj); }, process.env.PJ || 'mateo');
await page.evaluate(() => document.getElementById('btnNewGame').click());
await new Promise((r) => setTimeout(r, 500));
await page.evaluate(() => document.getElementById('btnStart').click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 90000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1000; g.isNight = false; for (const o of g.grievers) o.sleep?.(); window.requestAnimationFrame = () => 0; });
await new Promise((r) => setTimeout(r, 300));
await page.waitForFunction(() => window.__maze.game.renderer.charGroup.userData.tripo?.cuerpo, { timeout: 60000 }).catch(() => {});

const res = await page.evaluate(async (TRAZA) => {
  const traza = [];
  const g = window.__maze.game, w = g.world, V = w.vertical, p = g.player, inp = g.input, R = g.renderer;
  const shots = [];
  const frame = async () => { for (const k in inp.press) inp.press[k] = false; inp.keys?.clear?.(); p.update(1 / 30, inp, g); g.time += 1 / 30; R.render?.(g, 1 / 30); await new Promise((r) => setTimeout(r, 0)); };
  const cg = () => R.charGroup;
  const pies = () => {
    const gg = cg(), u = gg.userData, out = [];
    for (const s of ['l', 'r']) {
      const b = u.root.getObjectByName('foot_' + s), v = b.getWorldPosition(new b.position.constructor());
      out.push(+(v.y - w.pk.sueloAt(p.floor, v.x, v.z, gg.position.y + 0.45)).toFixed(3));
    }
    return out;
  };
  const camShot = (name) => { R.renderer.render(R.scene, R.camera); shots.push([name, R.renderer.domElement.toDataURL('image/jpeg', 0.85)]); };
  const sideShot = (name, st) => {
    const cam = R.camera.clone(), [[x0, y0], [x1, y1]] = st.path, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy);
    const P = cg().position;
    cam.position.set(P.x + dy / l * 3.2, P.y + 1.1, P.z - dx / l * 3.2); cam.lookAt(P.x, P.y + 0.8, P.z); cam.fov = 45; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    R.renderer.render(R.scene, cam); shots.push([name, R.renderer.domElement.toDataURL('image/jpeg', 0.85)]);
  };
  // llano: holgura de referencia del pie más bajo
  const flat = [];
  p.floor = 0;
  for (let i = 0; i < 40; i++) { inp.moveX = 0; inp.moveY = -1; await frame(); if (i > 10) flat.push(Math.min(...pies())); }
  inp.moveY = 0;
  const ref = flat.reduce((a, b) => a + b, 0) / flat.length;
  const out = { ref: +ref.toFixed(3), stairs: [] };
  // M14 §4: andando y corriendo, con espada, lanza, arco, escudo y armadura pesada
  const INV = await import('/src/inventory.js'), { ARMOR_SETS } = await import('/src/data/armorsets.js');
  const { armorWeight } = await import('/src/data/items.js');
  const kgSet = (S) => Object.values(S.pieces).reduce((a, id) => a + (armorWeight(id) || 0), 0);
  const pesada = [...ARMOR_SETS].sort((a, b) => kgSet(b) - kgSet(a))[0];
  const VARS = [
    { v: 'andar', kinds: ['casa', 'escalinata'] }, { v: 'correr', run: true, kinds: ['casa', 'escalinata'] },
    { v: 'espada', weapon: 'machete' }, { v: 'lanza', weapon: 'spear' }, { v: 'arco', weapon: 'bow' },
    { v: 'escudo', weapon: 'machete', shield: true }, { v: 'pesada', armor: pesada },
  ];
  p.maxStamina = p.stamina = 1e6;
  for (const VA of VARS) {
  p.weapon = VA.weapon || 'fists';
  if (VA.shield) INV.equipNew(g, INV.makeInstance(p, 'escudo_cometa', { rar: 'comun', from: 'prueba' }));
  if (VA.armor) for (const id of Object.values(VA.armor.pieces)) INV.equipNew(g, INV.makeInstance(p, id, { rar: 'comun', from: 'prueba' }));
  g.syncGear?.(true);
  for (let i = 0; i < 4; i++) await frame();
  for (const kind of VA.kinds || ['casa']) {
    const st = V?.stairs.find((o) => o.kind === kind);
    if (!st) continue;
    const r = { kind, v: VA.v, id: st.id, to: st.to, armadura: VA.armor ? `${VA.armor.name} (${kgSet(VA.armor).toFixed(1)} kg)` : undefined };
    for (const sentido of ['sube', 'baja']) {
      let [[x0, y0], [x1, y1]] = st.path;
      if (sentido === 'baja') [x0, y0, x1, y1] = [x1, y1, x0, y0];
      p.floor = st.f; p.x = x0; p.y = y0; p.z = sentido === 'baja' ? st.to : 0; p.vz = 0; p.vx = p.vy = 0; p.resting = null; p.crouch = false;
      p.mv.st = 'ground'; p.mv.act = null; p.mv.landT = 0; p.stamina = p.maxStamina;
      R._pzVis = null;
      let prevY = null, prevDy = null, prevH = null, tiron = 0, exceso = 0, maxJump = 0, maxUpZ = 0, prevZ = p.z, holg = [], jumps = 0, n = 0;
      for (let i = 0; i < 260; i++) {
        p.dir = p.body = Math.atan2(y1 - p.y, x1 - p.x);
        inp.moveX = 0; inp.moveY = -1; inp.run = !!VA.run; p.stamina = 1e6;
        await frame(); n++;
        const y = cg().position.y;
        const hx = cg().position.x, hz = cg().position.z;
        if (prevY != null) {
          const dy = y - prevY, dh = Math.hypot(hx - prevH[0], hz - prevH[1]);
          maxJump = Math.max(maxJump, Math.abs(dy));
          // salto = lo que sube o baja de más respecto a la pendiente de la escalera (0,2/0,327 ≈ 0,61)
          exceso = Math.max(exceso, Math.abs(dy) - 0.62 * dh);
          if (prevDy != null) tiron = Math.max(tiron, Math.abs(dy - prevDy));
          prevDy = dy;
        }
        prevY = y; prevH = [hx, hz];
        if ((p.z || 0) - prevZ > maxUpZ) maxUpZ = (p.z || 0) - prevZ;
        prevZ = p.z || 0;
        if (p.mv.st === 'air' && p.vz > 0.5) jumps++;
        const onStair = w.pk.rampaAt(p.floor, p.x, p.y) != null;
        if (onStair) holg.push(Math.min(...pies()));
        if (i === (VA.run ? 9 : 18) && (VA.v === 'andar' || sentido === 'sube')) { const nm = VA.v === 'andar' ? `${kind}-${sentido}` : `${kind}-${VA.v}-${sentido}`; camShot(`${nm}-camara`); sideShot(`${nm}-lado`, st); }
        if (TRAZA) traza.push([VA.v + kind[0] + sentido[0], i, +p.x.toFixed(2), +p.y.toFixed(2), +(p.z || 0).toFixed(2), w.pk.rampaAt(p.floor, p.x, p.y)?.toFixed(2) ?? '-', +y.toFixed(2), p.mv.st, +(p.speedNow || 0).toFixed(2)]);
        if (Math.hypot(x1 - p.x, y1 - p.y) < 0.35) break;
      }
      inp.moveY = 0;
      holg.sort((a, b) => a - b);
      r[sentido] = { z: +(p.z || 0).toFixed(2), frames: n, saltoCuerpo: +maxJump.toFixed(3), exceso: +exceso.toFixed(3), tiron: +tiron.toFixed(3), contrahuella: +maxUpZ.toFixed(3), jumps,
        holgura: holg.length ? { min: holg[0], med: holg[holg.length >> 1], max: holg.at(-1), n: holg.length } : null };
    }
    out.stairs.push(r);
  }
  }
  out.shots = shots; out.traza = traza;
  return out;
}, !!process.env.TRAZA);
for (const [n, d] of res.shots) writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
delete res.shots;
if (res.traza?.length) { writeFileSync(`${OUT}/traza.json`, JSON.stringify(res.traza)); }
delete res.traza;
console.log(JSON.stringify(res, null, 1));
for (const s of res.stairs) {
  const K = `${s.kind} · ${s.v}${s.armadura ? ' · ' + s.armadura : ''}`, rapido = s.v === 'correr';
  ok(Math.abs(s.sube.z - s.to) < 0.05 && s.sube.jumps === 0, `${K}: sube hasta arriba (${s.to})`, { z: s.sube.z, frames: s.sube.frames });
  ok(s.baja.z < 0.05 && s.baja.jumps === 0, `${K}: baja hasta el suelo`, { z: s.baja.z, frames: s.baja.frames });
  ok(s.sube.contrahuella <= 0.21, `${K}: contrahuella de medio peldaño (≤ 0,21)`, s.sube.contrahuella);
  const lt = rapido ? 0.07 : 0.04;
  ok(s.sube.exceso < 0.03 && s.baja.exceso < 0.03 && s.sube.tiron < lt && s.baja.tiron < lt, `${K}: el cuerpo sigue la pendiente sin saltos (exceso < 3 cm; cambio de velocidad vertical < ${lt * 100} cm/fotograma)`, [s.sube.exceso, s.baja.exceso, s.sube.tiron, s.baja.tiron]);
  for (const k of ['sube', 'baja']) {
    const h = s[k].holgura;
    // corriendo, el pie de apoyo pasa menos tiempo en el peldaño y la zancada salta más de un medio peldaño
    ok(h && h.min > res.ref - 0.06 && h.med < res.ref + (rapido ? 0.14 : 0.08), `${K} (${k}): el pie de apoyo pisa su peldaño (ni dentro ni flotando; llano ${res.ref})`, h);
  }
}
ok(!errors.length, 'sin errores de JavaScript', errors.slice(0, 3));
await browser.close();
console.log(bad ? `escaleras: ${bad} FALLAS` : `escaleras: TODO OK (${okN})`);
process.exit(bad ? 1 : 0);
