/* M14 §3 y §5 · Locomoción sin patinar, traspaso de peso y pasos bajos (en la partida, con la física y el render reales).
   · Pies: para cada marcha (andar, trote lento, trote, carrera, agachado, curvas y media vuelta) se mide fotograma a
     fotograma el deslizamiento CON SIGNO del punto de apoyo de cada pie (el más bajo de talón y punta, a < 6 cm del
     suelo) a lo largo del cuerpo: 0 = clavado; + = va con el cuerpo (animación lenta); − = resbala hacia atrás
     (animación rápida). Antes de M14, al trotar y correr resbalaba a −2,2 y −2,6 m/s (zancadas de 3,7 y 4,7 m).
   · Peso: al arrancar y acelerar el tronco se adelanta; al frenar se echa atrás (actor3d: u._peso).
   · Pasos bajos (losa, cobertizo, tronco: techo a 1,05): agachado y con mochila, lanza, arco y escudo a la espalda,
     nada atraviesa el techo (coronilla, mochila y lo guardado, medido sobre los vértices reales), los pies siguen
     apoyados y el cuerpo vuelve a su postura al salir.
   Capturas en docs/m14/locomocion/.  Uso: servidor en :8010 (o PORT) y node tools/test-m14-locomocion.mjs */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = process.env.PORT || 8010;
const OUT = process.env.OUT || 'docs/m14/locomocion';
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1200000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 480, height: 270, deviceScaleFactor: 1 });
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
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1e6; g.isNight = false; for (const o of g.grievers) o.sleep?.(); window.requestAnimationFrame = () => 0; });
await page.waitForFunction(() => window.__maze.game.renderer.charGroup.userData.tripo?.cuerpo, { timeout: 60000 }).catch(() => {});

// todo en el navegador, por fases (cada una en su propia llamada: SwiftShader es lento)
await page.evaluate(async () => {
  const T = window.__t = {};
  const g = window.__maze.game, w = g.world, p = g.player, inp = g.input, R = g.renderer;
  const THREE = await import('/vendor/three.module.js');
  const DT = 1 / 30, shots = [];
  const frame = async () => { for (const k in inp.press) inp.press[k] = false; inp.keys?.clear?.(); p.update(DT, inp, g); g.time += DT; R._lastT = performance.now() - 1000 * DT; R.render?.(g, DT); await new Promise((r) => setTimeout(r, 0)); };
  const u = () => R.charGroup.userData;
  const V = () => new THREE.Vector3();
  const bone = (n) => u().root.getObjectByName(n);
  const x0 = p.x, y0 = p.y;
  let dirOk = 0;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 16) { let d = 0; for (; d < 40; d += 0.5) if (w.circleBlocked(p.floor, x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, 0.6)) break; if (d >= 40) { dirOk = a; break; } }
  const reset = () => { p.x = x0; p.y = y0; p.z = 0; p.vx = p.vy = 0; p.dir = p.body = dirOk; p.crouch = false; p.mv.st = 'ground'; p.mv.act = null; p.mv.landT = 0; p.stamina = p.maxStamina = 1e6; p.stanceT = 0; R._pzVis = null; };
  const out = { pies: {}, peso: {}, bajo: [] };
  Object.assign(T, { g, w, p, inp, R, THREE, DT, shots, frame, u, V, bone, reset, out });
  // ---- pies
  T.pies = async (name, setup, n = 75, each) => {
    reset(); setup?.();
    let prev = null; const sl = [], hs = [];
    for (let i = 0; i < n; i++) {
      each?.(i);
      p.stamina = 1e6;
      await frame();
      const gy = R.charGroup.position.y, by = p.body ?? p.dir, fx = Math.cos(by), fz = Math.sin(by);
      const cur = {};
      for (const sd of ['l', 'r']) {
        const f = bone('foot_' + sd).getWorldPosition(V()), b = (bone('ball_' + sd) || bone('foot_' + sd)).getWorldPosition(V());
        cur[sd] = b.y < f.y ? b : f;
      }
      if (prev && i > 15) for (const sd of ['l', 'r']) {
        const c = cur[sd], q = prev[sd];
        if (c.y - gy < 0.06 && q.y - gy < 0.06) sl.push(((c.x - q.x) * fx + (c.z - q.z) * fz) / DT);
      }
      hs.push(p.speedNow);
      prev = cur;
    }
    inp.moveX = 0; inp.moveY = 0; inp.run = inp.trot = false;
    sl.sort((a, b) => a - b);
    const q = (k) => +(sl[Math.floor(sl.length * k)] || 0).toFixed(2);
    out.pies[name] = { v: +(hs.slice(20).reduce((a, b) => a + b, 0) / Math.max(1, hs.length - 20)).toFixed(2), med: q(0.5), p25: q(0.25), p75: q(0.75), n: sl.length };
  };
  p.weapon = 'fists';
});
const fase = (fn, arg) => page.evaluate(fn, arg);
for (const k of ['andar', 'trote-lento', 'trote', 'carrera', 'agachado', 'curva-andando', 'curva-corriendo']) {
  await fase(async (k) => {
    const { p, inp } = window.__t;
    const LM = await import('/src/locomotion.js'), T0 = LM.LOCO.speed.trot;
    const S = {
      andar: [() => { inp.moveY = -1; }],
      'trote-lento': [() => { inp.moveY = -1; inp.trot = true; LM.LOCO.speed.trot = 3.0; }],
      trote: [() => { inp.moveY = -1; inp.trot = true; }],
      carrera: [() => { inp.moveY = -1; inp.run = true; }],
      agachado: [() => { inp.moveY = -1; p.crouch = true; }],
      'curva-andando': [() => { inp.moveY = -1; }, () => { p.dir += 0.06; }],
      'curva-corriendo': [() => { inp.moveY = -1; inp.run = true; }, () => { p.dir += 0.05; }],
    }[k];
    await window.__t.pies(k, S[0], 75, S[1]);
    LM.LOCO.speed.trot = T0;
  }, k);
}
const res = await page.evaluate(async () => {
  const { g, w, p, inp, R, THREE, DT, shots, frame, u, V, bone, reset, out } = window.__t;
  // ---- traspaso de peso: arrancar a correr y frenar en seco
  {
    reset();
    const traza = [];
    for (let i = 0; i < 70; i++) {
      inp.moveY = i >= 5 && i < 45 ? -1 : 0; inp.run = i >= 5 && i < 45;
      p.stamina = 1e6;
      await frame();
      traza.push(+(u()._peso || 0).toFixed(3));
    }
    inp.moveY = 0; inp.run = false;
    out.peso = { arranque: Math.max(...traza.slice(5, 20)), crucero: traza[40], frenada: Math.min(...traza.slice(45, 62)), final: traza[69] };
  }
  // ---- pasos bajos
  const INV = await import('/src/inventory.js');
  const { alturaMax } = await import('/src/actor3d.js');
  p.hasBackpack = true;
  p.weapons = [...new Set([...(p.weapons || []), 'machete', 'bow', 'spear'])];
  INV.equipNew?.(g, INV.makeInstance(p, 'escudo_cometa', { rar: 'comun', from: 'prueba' }));
  p.weapon = 'machete';
  g.syncGear?.(true);
  for (let i = 0; i < 6; i++) await frame();
  // de pie, sin techo: alturas de referencia (lo que hay que bajar)
  {
    reset();
    for (let i = 0; i < 10; i++) await frame();
    const U = u(), gy = R.charGroup.position.y;
    out.dePie = { cabeza: +(bone('Head').getWorldPosition(V()).y + 0.17 - gy).toFixed(2), mochila: +(alturaMax(U.bag) - gy).toFixed(2) };
  }
  const crawl = w.pk.feats.filter((f) => f.k === 'crawl' && f.f === 0).slice(0, 4);
  const box = new THREE.Box3();
  const precisa = (o) => { if (!o?.visible) return -9; for (let q = o.parent; q; q = q.parent) if (!q.visible) return -9; box.setFromObject(o, true); return box.isEmpty() ? -9 : box.max.y; };
  for (const ft of crawl) {
    const ax = ft.axis || ((ft.x1 - ft.x0) < (ft.y1 - ft.y0) ? 'x' : 'y');   // sin eje declarado se cruza por el lado corto
    const ang = ax === 'y' ? Math.PI / 2 : 0;
    const cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2, len = ax === 'y' ? ft.y1 - ft.y0 : ft.x1 - ft.x0;
    reset();
    p.floor = ft.f; p.x = cx - Math.cos(ang) * (len / 2 + 1.6); p.y = cy - Math.sin(ang) * (len / 2 + 1.6); p.dir = p.body = ang;
    const r = { id: ft.id, style: ft.style, h: ft.h, debajo: 0, agachado: 0, tope: -9, pieza: '', pies: 0, piesMal: 0 };
    let shot = false, after = 0;
    for (let i = 0; i < 130; i++) {
      inp.moveY = -1; p.dir = ang;
      await frame();
      const under = p.x > ft.x0 + 0.15 && p.x < ft.x1 - 0.15 && p.y > ft.y0 + 0.15 && p.y < ft.y1 - 0.15;
      if (!under) { if (r.debajo > 0) after++; if (after > 45) break; continue; }
      r.debajo++; if (p.crouch) r.agachado++;
      const U = u(), gy = R.charGroup.position.y;
      const m = { cabeza: bone('Head').getWorldPosition(V()).y + 0.17, mochila: precisa(U.bag), escudo: precisa(U.shield) };
      for (const [k, o] of Object.entries(U.weapons || {})) m[k] = precisa(o);
      for (const [k, v] of Object.entries(m)) if (v - gy > r.tope) { r.tope = v - gy; r.pieza = k; }
      // pies apoyados: el más bajo de los dos, a ras de suelo
      const fy = Math.min(bone('foot_l').getWorldPosition(V()).y, bone('foot_r').getWorldPosition(V()).y) - gy;
      r.pies++; if (fy < -0.04 || fy > 0.2) r.piesMal++;
      if (!shot && Math.abs((ax === 'y' ? p.y - cy : p.x - cx)) < 0.3) {
        shot = true;
        const cam = R.camera.clone(), P = R.charGroup.position;
        // baja y en diagonal desde dentro del paso (de lado puro quedaría dentro del muro en los pasillos)
        const half = ((ax === 'y' ? ft.x1 - ft.x0 : ft.y1 - ft.y0) / 2) - 0.25, sd = Math.max(0.2, Math.min(1.1, half));
        cam.position.set(P.x - Math.cos(ang) * 1.9 + Math.sin(ang) * sd, P.y + 0.42, P.z - Math.sin(ang) * 1.9 - Math.cos(ang) * sd);
        cam.lookAt(P.x, P.y + 0.55, P.z); cam.fov = 70; cam.near = 0.05; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        R.renderer.render(R.scene, cam); shots.push([`paso-bajo-${ft.style}-${ft.id}-lado`, R.renderer.domElement.toDataURL('image/jpeg', 0.85)]);
        R.renderer.render(R.scene, R.camera); shots.push([`paso-bajo-${ft.style}-${ft.id}-camara`, R.renderer.domElement.toDataURL('image/jpeg', 0.85)]);
      }
    }
    inp.moveY = 0;
    r.tope = +r.tope.toFixed(3);
    r.bajoFinal = +((u()._bajo?.a || 0) + (u()._bajo?.d || 0)).toFixed(3);
    out.bajo.push(r);
  }
  return { out, shots };
});
for (const [n, d] of res.shots) writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
const O = res.out;
console.log(JSON.stringify(O, null, 1));
for (const [k, s] of Object.entries(O.pies)) {
  const lim = k.startsWith('curva') ? 0.45 : 0.35;
  ok(s.n >= 8 && Math.abs(s.med) < lim, `pies · ${k} (${s.v} m/s): el pie apoyado no patina (mediana |${s.med}| < ${lim} m/s)`, s);
}
ok(O.peso.arranque > 0.05, 'peso: al arrancar a correr el tronco se adelanta', O.peso);
ok(O.peso.frenada < -0.04, 'peso: al frenar en seco el tronco se echa atrás', O.peso);
ok(Math.abs(O.peso.final) < 0.03, 'peso: parado, vuelve a su postura', O.peso.final);
ok(O.dePie.mochila > 1.1, 'referencia: de pie, la mochila pasa de la altura de un paso bajo (1,05)', O.dePie);
ok(O.bajo.length >= 2, 'pasos bajos encontrados en el piso 0', O.bajo.length);
for (const b of O.bajo) {
  const K = `paso bajo ${b.style} #${b.id}`;
  ok(b.debajo > 10 && b.agachado === b.debajo, `${K}: lo atraviesa agachado`, { debajo: b.debajo, agachado: b.agachado });
  ok(b.tope < b.h, `${K}: nada atraviesa el techo (lo más alto: ${b.pieza} a ${b.tope} < ${b.h})`, b.tope);
  ok(b.piesMal === 0, `${K}: los pies siguen apoyados en el suelo`, b.piesMal);
  ok(b.bajoFinal < 0.05, `${K}: al salir, el cuerpo recupera su postura`, b.bajoFinal);
}
ok(errors.length === 0, 'sin errores de JavaScript', errors.slice(0, 3));
console.log(bad ? `FALLOS: ${bad} (de ${bad + okN})` : `TODO OK (${okN})`);
await browser.close();
process.exit(bad ? 1 : 0);
