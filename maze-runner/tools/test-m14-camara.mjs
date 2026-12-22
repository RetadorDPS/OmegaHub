/* M14 §6 · La cámara en cada momento del juego (en la partida, con la física y el render reales).
   Para cada situación —explorar andando, correr, un pasillo, un paso bajo agachado, trepar, subir una escalera,
   pelear con un rival delante y apuntar con el arco— se mide fotograma a fotograma:
     · que se vea al personaje: cabeza, pecho y cadera dentro de la imagen y sin nada delante (rayos contra la escena);
     · que la cámara no esté dentro de un muro, del suelo ni de un techo (volumen de src/camvol.js);
     · que no tiemble: salto máximo de la cámara respecto del personaje entre dos fotogramas;
     · lo propio de cada situación: trepando, el borde de arriba en la imagen; peleando, el rival también;
       con el arco, el centro de la mira libre (ni el cuerpo ni el hombro tapan el blanco).
   Y los ajustes de Cámara: sensibilidad por eje, invertir X, campo de visión, hombro, intensidad de seguimiento,
   «Restaurar» y que todo quede guardado.
   Capturas desde la cámara del juego en docs/m14/camara/.  Uso: servidor en :8010 (o PORT) y node tools/test-m14-camara.mjs */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = process.env.PORT || 8010;
const OUT = process.env.OUT || 'docs/m14/camara';
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1200000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 800, height: 450, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let bad = 0, okN = 0;
const ok = (c, m, d) => { console.log(`  ${c ? '✓' : '✗'} ${m}`, d === undefined ? '' : JSON.stringify(d)); c ? okN++ : bad++; };

await page.goto(`http://127.0.0.1:${PORT}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'mateo'); });
await page.evaluate(() => document.getElementById('btnNewGame').click());
await new Promise((r) => setTimeout(r, 500));
await page.evaluate(() => document.getElementById('btnStart').click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 90000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1e6; g.isNight = false; for (const o of g.grievers) o.sleep?.(); window.requestAnimationFrame = () => 0; });
await page.waitForFunction(() => window.__maze.game.renderer.charGroup.userData.tripo?.cuerpo, { timeout: 60000 }).catch(() => {});

const res = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world, p = g.player, inp = g.input, R = g.renderer, L = w.pk;
  const THREE = await import('/vendor/three.module.js');
  const CV = await import('/src/camvol.js');
  const DT = 1 / 30, shots = [];
  const frame = (o = {}) => {
    for (const k in inp.press) inp.press[k] = false;
    inp.keys?.clear?.();
    inp.moveX = o.mx || 0; inp.moveY = o.my || 0; inp.run = !!o.run; inp.trot = false;
    if (o.jump) inp.press.jump = true;
    p.stamina = p.maxStamina = 1e6;
    o.each?.();
    p.update(DT, inp, g); g.time += DT; R._lastT = performance.now() - 1000 * DT; R.render?.(g, DT);   // el render, al ritmo del juego
  };
  const reset = (x, y, dir, f = 0) => {
    p.x = x; p.y = y; p.floor = f; p.dir = dir; p.body = dir; p.z = 0; p.vz = 0; p.vx = p.vy = 0; p.crouch = false; p.resting = null;
    p.mv.st = 'ground'; p.mv.t = 0; p.mv.landT = 0; p.mv.buf = 0; p.mv.cd = 0; p.mv.act = null; p.pitch = 0; p.draw = 0; p.drawHold = false;
    p.health = p.maxHealth; p.dodge = null; p.atk = null; p.stanceT = 0; p.lockOn = null; R._pzVis = null; R._camPos = null; R._camZ = null;
    for (let i = 0; i < 24; i++) { if (R.pk3d) R.pk3d.t = 0; frame(); }
  };
  const free = (x, y) => !w.circleBlocked(0, x, y, 0.5);
  // ¿se ve este punto? dentro de la imagen y sin nada delante (rayo contra la escena, sin el personaje ni efectos)
  const ray = new THREE.Raycaster(), V = new THREE.Vector3();
  const tapan = [];
  R.scene.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) tapan.push(o); });
  const enChar = (o) => { for (let q = o; q; q = q.parent) if (q === R.charGroup) return true; return false; };
  const visto = (P, ignore) => {
    V.copy(P).project(R.camera);
    if (!(Math.abs(V.x) < 0.97 && V.y > -0.97 && V.y < 0.97 && V.z < 1)) return { dentro: false, libre: false, ndc: [+V.x.toFixed(2), +V.y.toFixed(2)] };
    const C = R.camera.position, d = P.distanceTo(C);
    ray.set(C, V.copy(P).sub(C).normalize()); ray.far = d - 0.12; ray.near = R.camera.near;
    const hit = ray.intersectObjects(tapan, false).find((h) => {
      const o = h.object; if (!o.visible || enChar(o) || (ignore && ignore(o))) return false;
      for (let q = o.parent; q; q = q.parent) if (!q.visible) return false;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      return !(m && (m.transparent && m.opacity < 0.9)) && !(m && m.visible === false) && !o.userData?.noCam;
    });
    return { dentro: true, libre: !hit, por: hit ? (hit.object.name || hit.object.parent?.name || hit.object.type) : null };
  };
  const huesos = () => { const r = R.charGroup.userData.root; return ['Head', 'spine_02', 'pelvis'].map((n) => r.getObjectByName(n)?.getWorldPosition(new THREE.Vector3())).filter(Boolean); };
  const camDentro = () => { const C = R.camera.position; return CV.sphereSolid(w, p.floor, C.x, C.y, C.z, 0.06); };
  // mide una situación: n fotogramas con la entrada o, y comprobaciones extra
  const medir = (nombre, n, o = {}, extra) => {
    const r = { nombre, n: 0, visto: 0, tapado: 0, fuera: 0, dentroMuro: 0, tiembla: 0, porTapa: {}, extra: {} };
    let prev = null, prev2 = null;
    for (let i = 0; i < n; i++) {
      frame(o);
      if (i < (o.desde ?? 8)) continue;
      r.n++;
      const hs = huesos().map((P) => visto(P));
      const okH = hs.filter((h) => h.dentro && h.libre).length;
      if (okH >= 2 && R.charGroup.visible) r.visto++;
      if (hs.some((h) => !h.dentro)) r.fuera++;
      for (const h of hs) if (h.dentro && !h.libre) { r.tapado++; r.porTapa[h.por] = (r.porTapa[h.por] || 0) + 1; }
      if (camDentro()) r.dentroMuro++;
      // tirón: cambio brusco de la velocidad de la cámara respecto del cuerpo (segunda diferencia); seguir a un cuerpo
      // que corre o girar la cámara a mano la mueven mucho, pero con suavidad
      const rel = R.camera.position.clone().sub(R.charGroup.position);
      if (prev && prev2) r.tiembla = Math.max(r.tiembla, rel.clone().sub(prev).sub(prev).add(prev2).length());
      prev2 = prev; prev = rel;
      extra?.(r, i);
      if (o.shotAt === i) shots.push([nombre, R.renderer.domElement.toDataURL('image/jpeg', 0.85)]);
    }
    r.vistoPct = +(r.visto / Math.max(1, r.n)).toFixed(2);
    r.tiembla = +r.tiembla.toFixed(3);
    r.dist = +R.camera.position.distanceTo(R.charGroup.position).toFixed(2);
    r.fov = +R.camera.fov.toFixed(1);
    return r;
  };
  const out = [];
  // 1-2) campo abierto: andar y correr (sitio con 30 m libres)
  const x0 = p.x, y0 = p.y;
  let dir0 = 0;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 16) { let d = 0; for (; d < 30; d += 0.5) if (!free(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d)) break; if (d >= 30) { dir0 = a; break; } }
  reset(x0, y0, dir0);
  out.push(medir('explorar-andando', 50, { my: -1, shotAt: 40 }));
  reset(x0, y0, dir0);
  out.push(medir('correr', 50, { my: -1, run: true, shotAt: 40 }));
  // giro rápido de cámara corriendo
  reset(x0, y0, dir0);
  out.push(medir('correr-girando', 50, { my: -1, run: true, each: () => { inp.lookX = (inp.lookX || 0) + 0.06; }, shotAt: 40 }));
  // 3) pasillo estrecho (el más estrecho cerca del inicio: anchura medida por el contexto de cámara)
  {
    let best = null;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 6000 && !best; k++) {
      const x = 2 + rnd() * (w.W - 4), y = 2 + rnd() * (w.H - 4);
      if (!free(x, y)) continue;
      for (const a of [0, Math.PI / 2]) {
        const s = Math.sin(a), c = Math.cos(a);
        let l = 0, rr = 0, f = 0;
        for (; l < 3; l += 0.1) if (w.circleBlocked(0, x - s * l, y + c * l, 0.05)) break;
        for (; rr < 3; rr += 0.1) if (w.circleBlocked(0, x + s * rr, y - c * rr, 0.05)) break;
        for (; f < 8; f += 0.5) if (!free(x + c * f, y + s * f)) break;
        if (l + rr < 2.6 && f >= 8) { best = { x, y, a }; break; }
      }
    }
    if (best) { reset(best.x, best.y, best.a); out.push(medir('pasillo-estrecho', 40, { my: -1, shotAt: 30 })); } else out.push({ nombre: 'pasillo-estrecho', noHay: true });
  }
  // 4) paso bajo agachado (losa a 1,05)
  {
    const ft = L.feats.find((f) => f.k === 'crawl' && f.f === 0 && f.axis);
    if (ft) {
      const ang = ft.axis === 'y' ? Math.PI / 2 : 0, cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2, len = ft.axis === 'y' ? ft.y1 - ft.y0 : ft.x1 - ft.x0;
      reset(cx - Math.cos(ang) * (len / 2 + 1.5), cy - Math.sin(ang) * (len / 2 + 1.5), ang);
      p.hasBackpack = true;
      let mid = -1;
      const r = medir('paso-bajo', 70, { my: -1, desde: 0, each: () => { p.dir = ang; } }, (rr, i) => {
        const under = p.x > ft.x0 && p.x < ft.x1 && p.y > ft.y0 && p.y < ft.y1;
        if (under) { rr.extra.bajo = (rr.extra.bajo || 0) + 1; const hs = huesos().map((P) => visto(P)); if (hs.filter((h) => h.dentro && h.libre).length >= 2) rr.extra.vistoBajo = (rr.extra.vistoBajo || 0) + 1; }
        if (under && mid < 0 && Math.abs(ft.axis === 'y' ? p.y - cy : p.x - cx) < 0.3) { mid = i; shots.push(['paso-bajo', R.renderer.domElement.toDataURL('image/jpeg', 0.85)]); }
      });
      r.extra.vistoBajoPct = +((r.extra.vistoBajo || 0) / Math.max(1, r.extra.bajo || 0)).toFixed(2);
      out.push(r);
    }
  }
  // 5) trepar: el borde de arriba en la imagen
  {
    const freeZ = (x, y, z) => { const prev = w.pkCtx; w.pkCtx = { who: 'player', z, crouch: false }; const okk = !w.circleBlocked(0, x, y, p.radius); w.pkCtx = prev; return okk; };
    let s = null;
    for (const ft of L.feats) {
      if (s || ft.f !== 0 || !(ft.h >= 3)) continue;
      const cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2;
      for (const [nx, ny] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const x = nx ? (nx < 0 ? ft.x0 - 0.9 : ft.x1 + 0.9) : cx, y = ny ? (ny < 0 ? ft.y0 - 0.9 : ft.y1 + 0.9) : cy;
        if (!freeZ(x, y, 0) || L.groundAt(0, x, y, 0) > 0.05) continue;
        const r = L.probe(0, x, y, -nx, -ny, 0, freeZ);
        if (r && r.act === 'climb') { s = { x, y, dir: Math.atan2(-ny, -nx), h: ft.h, ex: nx ? (nx < 0 ? ft.x0 : ft.x1) : cx, ey: ny ? (ny < 0 ? ft.y0 : ft.y1) : cy }; break; }
      }
    }
    if (s) {
      reset(s.x, s.y, s.dir);
      frame({ my: -1, jump: true });
      let borde = 0, n = 0;
      const r = medir('trepar', 90, { my: -1, desde: 4 }, (rr, i) => {
        if (p.mv.st !== 'climb') return;
        n++;
        V.set(s.ex, s.h, s.ey).project(R.camera);
        if (Math.abs(V.x) < 0.97 && V.y < 0.97 && V.y > -0.97 && V.z < 1) borde++;
        if (n === 25) shots.push(['trepar', R.renderer.domElement.toDataURL('image/jpeg', 0.85)]);
      });
      r.extra.trepando = n; r.extra.bordePct = +(borde / Math.max(1, n)).toFixed(2); r.extra.h = s.h;
      out.push(r);
    }
  }
  // 6) escalera de casa: subiendo
  {
    const st = w.vertical?.stairs.find((o) => o.kind === 'casa');
    if (st) {
      const [[a0, b0], [a1, b1]] = st.path;
      reset(a0, b0, Math.atan2(b1 - b0, a1 - a0), st.f);
      out.push(medir('escalera', 60, { my: -1, desde: 4, shotAt: 30, each: () => { p.dir = p.body = Math.atan2(b1 - p.y, a1 - p.x); } }));
    }
  }
  // 7) combate: un rival despierto a 3,5 m delante (sitio abierto)
  {
    reset(x0, y0, dir0);
    const e = g.grievers.find((o) => !o.dead && !o.boss) || g.grievers[0];
    if (e) {
      const keep = { x: e.x, y: e.y, floor: e.floor, state: e.state, parked: e.parked };
      const put = () => { e.x = p.x + Math.cos(p.body) * 3.5; e.y = p.y + Math.sin(p.body) * 3.5; e.floor = p.floor; e.parked = false; e.state = 2; e.atk = null; e.vx = e.vy = 0; };
      put();
      p.weapon = 'machete'; p.lockOn = e;
      R.ctxT = 0;
      const r = medir('combate', 40, { desde: 10, each: () => { put(); p.stanceT = 9; }, shotAt: 30 }, (rr) => {
        const P = new THREE.Vector3(e.x, 1.0, e.y);
        const v = visto(P, (o) => { for (let q = o; q; q = q.parent) if (q.userData?.griever === e || q.userData?.ref === e) return true; return false; });
        if (v.dentro) rr.extra.rivalDentro = (rr.extra.rivalDentro || 0) + 1;
      });
      r.extra.rivalPct = +((r.extra.rivalDentro || 0) / Math.max(1, r.n)).toFixed(2);
      out.push(r);
      p.lockOn = null; Object.assign(e, keep);
    }
  }
  // 8) arco tensado: el centro de la mira libre y el personaje a un lado
  {
    reset(x0, y0, dir0);
    p.weapons = [...new Set([...(p.weapons || []), 'bow'])]; p.weapon = 'bow';
    const r = medir('arco-apuntando', 40, { desde: 15, each: () => { p.draw = 1; p.drawHold = true; p.stanceT = 9; }, shotAt: 30 }, (rr) => {
      ray.setFromCamera({ x: 0, y: 0 }, R.camera); ray.near = 0; ray.far = 30;
      const meCubre = ray.intersectObject(R.charGroup, true).some((h) => h.object.visible);
      if (!meCubre) rr.extra.miraLibre = (rr.extra.miraLibre || 0) + 1;
      // ¿a qué lado está el personaje en la imagen?
      V.copy(R.charGroup.position).setY(R.charGroup.position.y + 1.2).project(R.camera);
      rr.extra.ladoX = +V.x.toFixed(2);
    });
    r.extra.miraLibrePct = +((r.extra.miraLibre || 0) / Math.max(1, r.n)).toFixed(2);
    out.push(r);
    p.draw = 0; p.drawHold = false; p.weapon = 'fists';
  }
  return { out, shots };
});
for (const [n, d] of res.shots) writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
console.log(JSON.stringify(res.out, null, 1));
for (const r of res.out) {
  const K = r.nombre;
  if (r.noHay) { ok(false, `${K}: no se encontró el sitio para la prueba`); continue; }
  ok(r.vistoPct >= (K === 'trepar' ? 0.85 : 0.9), `${K}: se ve al personaje (cabeza, pecho y cadera en imagen y sin nada delante) ≥ ${K === 'trepar' ? 85 : 90} %`, { visto: r.vistoPct, tapan: r.porTapa });
  ok(r.dentroMuro === 0, `${K}: la cámara nunca está dentro de un muro, suelo o techo`, r.dentroMuro);
  ok(r.tiembla < 0.12, `${K}: sin tirones (cambio de velocidad de la cámara respecto del cuerpo < 12 cm/fotograma²)`, r.tiembla);
  if (K === 'paso-bajo') ok(r.extra.bajo > 5 && r.extra.vistoBajoPct >= 0.9, 'paso bajo: debajo de la losa se ve al personaje agachado', r.extra);
  if (K === 'trepar') ok(r.extra.trepando > 10 && r.extra.bordePct >= 0.8, 'trepando: el borde de arriba (adonde va) está en la imagen', r.extra);
  if (K === 'combate') ok(r.extra.rivalPct >= 0.9, 'combate: el rival también está en la imagen', r.extra);
  if (K === 'arco-apuntando') ok(r.extra.miraLibrePct >= 0.95 && Math.abs(r.extra.ladoX) > 0.08, 'arco: el centro de la mira libre y el personaje a un lado (sobre el hombro)', r.extra);
}

// ---------------- ajustes de cámara
const aj = await page.evaluate(async () => {
  const g = window.__maze.game, R = g.renderer, inp = g.input, p = g.player;
  const Store = await import('/src/storage.js');
  const out = {};
  const frame = () => { p.update(1 / 30, inp, g); g.time += 1 / 30; R._lastT = performance.now() - 1000 / 30; R.render?.(g, 1 / 30); };
  const ponte = (s) => { Store.saveSettings({ ...Store.getSettings(), ...s }); g.applySettings?.(Store.getSettings()); };
  const fovBase = (() => { ponte({ camFov: 1 }); for (let i = 0; i < 20; i++) frame(); return R.camera.fov; })();
  ponte({ camFov: 1.2 }); for (let i = 0; i < 20; i++) frame();
  out.fov = [+fovBase.toFixed(1), +R.camera.fov.toFixed(1)];
  ponte({ camFov: 1 });
  // hombro: posición de la cámara en el eje derecho del cuerpo
  const lado = (s) => { ponte({ camShoulder: s }); for (let i = 0; i < 45; i++) frame(); const b = p.dir, C = R.camera.position, P = R.charGroup.position; return +((C.x - P.x) * -Math.sin(b) + (C.z - P.z) * Math.cos(b)).toFixed(2); };
  out.hombro = { right: lado('right'), left: lado('left'), center: lado('center'), auto: lado('auto') };
  // sensibilidad por eje e invertir X
  const mira = (s) => { ponte(s); inp.lookX = 0.1; inp.lookY = 0.1; return [inp.consumeLookX(), inp.consumeLookY()]; };
  const base = mira({ sensX: 1, sensY: 1, invertX: false });
  const sx = mira({ sensX: 2, sensY: 0.5, invertX: false });
  const ix = mira({ sensX: 1, sensY: 1, invertX: true });
  out.sens = { base, sx, ix };
  // seguimiento: suavizado más firme → la cámara alcanza antes su sitio
  const segu = (k) => { ponte({ camFollow: k }); R._camPos = null; for (let i = 0; i < 5; i++) frame(); p.dir += 1.2; let n = 0; const b0 = R.camera.position.clone(); for (; n < 60; n++) { frame(); } return +R.camera.position.distanceTo(b0).toFixed(2); };
  out.segu = { suave: segu(0.5), firme: segu(1.5) };
  // Restaurar (botón de Ajustes)
  ponte({ sensX: 2, sensY: 0.6, invertX: true, camFov: 1.2, camShoulder: 'left', camFollow: 1.4, camDist: 1.2, invertY: true });
  window.__maze.ui?.bindSettings?.();
  const btn = document.getElementById('btnCamReset');
  out.hayBoton = !!btn;
  btn?.click();
  const s = Store.getSettings(), D = Store.CAM_DEFAULTS;
  out.restaurado = Object.keys(D).filter((k) => s[k] !== D[k]);
  out.controles = ['rngSensX', 'rngSensY', 'chkInvertX', 'rngCamFov', 'rngCamFollow', 'selCamShoulder', 'btnCamReset'].filter((id) => !document.getElementById(id));
  // guardar: valores puestos y releídos de localStorage
  ponte({ camShoulder: 'left', camFov: 1.1 });
  const raw = Object.values(localStorage).find((v) => /camShoulder/.test(v)) || '';
  out.guardado = /"camShoulder":"left"/.test(raw) && /"camFov":1\.1/.test(raw);
  ponte(D);
  return out;
});
console.log(JSON.stringify(aj));
ok(aj.fov[1] > aj.fov[0] * 1.12, 'ajuste: campo de visión 120 % abre la imagen', aj.fov);
ok(aj.hombro.right > 0.15 && aj.hombro.left < -0.15 && Math.abs(aj.hombro.center) < 0.1, 'ajuste: hombro derecho / izquierdo / centrado', aj.hombro);
ok(Math.abs(aj.sens.sx[0] / aj.sens.base[0] - 2) < 0.01 && Math.abs(aj.sens.sx[1] / aj.sens.base[1] - 0.5) < 0.01, 'ajuste: sensibilidad horizontal y vertical por separado', aj.sens);
ok(Math.abs(aj.sens.ix[0] + aj.sens.base[0]) < 1e-9 && aj.sens.ix[1] === aj.sens.base[1], 'ajuste: invertir eje X', aj.sens.ix);
ok(aj.segu.firme > aj.segu.suave, 'ajuste: intensidad de seguimiento (firme alcanza antes)', aj.segu);
ok(aj.hayBoton && aj.restaurado.length === 0, 'ajuste: «Restaurar» devuelve la cámara a sus valores predeterminados', aj.restaurado);
ok(aj.controles.length === 0, 'ajuste: los controles están en Ajustes', aj.controles);
ok(aj.guardado, 'ajuste: las preferencias se guardan');
ok(errors.length === 0, 'sin errores de JavaScript', errors.slice(0, 3));
// ---------------- cambiar de objetivo fijado (barrido rápido de cámara hacia un lado)
const lk = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inp = g.input, C = g.combat;
  const vivos = g.grievers.filter((o) => !o.dead && !o.boss).slice(0, 3);
  if (vivos.length < 3) return { no: vivos.length };
  // tres criaturas delante, a izquierda, centro y derecha del jugador (en un sitio con vista: se fuerza la línea de visión)
  const w = g.world, los = w.hasLineOfSight; w.hasLineOfSight = () => true;
  const put = (o, da) => { const a = p.dir + da; o.x = p.x + Math.cos(a) * 6; o.y = p.y + Math.sin(a) * 6; o.floor = p.floor; o.dormant = false; o.parked = false; };   // active = !dead && !dormant
  const [L, M, R] = vivos; put(L, -0.5); put(M, 0); put(R, 0.5);
  const step = (dl) => { for (const o of vivos) o.x = o.x; p.lookD = dl; C.lockUpdate(1 / 30); p.lookD = 0; };
  p.lockOn = M; C._flick = 0; C._flickT = 0;
  const out = { inicio: p.lockOn === M };
  // barrido lento (no cambia): 0,05 rad por fotograma durante 0,3 s… se reparte en ventanas que expiran
  for (let i = 0; i < 20; i++) { step(i % 8 === 0 ? 0.04 : 0); }
  out.lentoSigue = p.lockOn === M;
  // barrido rápido en sentido positivo (0,2 + 0,2 en dos fotogramas)
  step(0.2); step(0.2);
  out.positivo = p.lockOn === R ? 'R' : p.lockOn === L ? 'L' : p.lockOn === M ? 'M' : '?';
  for (let i = 0; i < 15; i++) step(0);
  step(-0.2); step(-0.2);
  out.vuelta = p.lockOn === M ? 'M' : p.lockOn === L ? 'L' : p.lockOn === R ? 'R' : '?';
  for (let i = 0; i < 15; i++) step(0);
  step(-0.2); step(-0.2);
  out.negativo = p.lockOn === L ? 'L' : p.lockOn === M ? 'M' : p.lockOn === R ? 'R' : '?';
  w.hasLineOfSight = los; p.lockOn = null;
  return out;
});
ok(lk.inicio && lk.lentoSigue, 'objetivo fijado: mover la cámara despacio no lo suelta ni lo cambia', lk);
ok(lk.positivo === 'R' && lk.vuelta === 'M' && lk.negativo === 'L', 'objetivo fijado: un barrido rápido hacia un lado pasa a la criatura de ese lado', lk);
console.log(bad ? `FALLOS: ${bad} (de ${bad + okN})` : `TODO OK (${okN})`);
await browser.close();
process.exit(bad ? 1 : 0);
