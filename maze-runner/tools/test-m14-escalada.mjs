/* M14 §5 · Trepar, colgarse, subir bordes y superar muros con contactos reales (en la partida, física y render del juego).
   Para cada acción se busca un sitio de verdad en el mundo y se juega fotograma a fotograma (1/30 s) con Mateo:
     · trepar (cara escalable): las manos y los pies llegan a sus asideros (error de IK), están sobre la pared, NO
       resbalan mientras sujetan (el asidero quieto en el mundo) y cambian de asidero por turnos y en diagonal;
     · colgarse y subir el borde: las dos manos en el canto mientras cuelga;
     · subir a una plataforma (mantle): manos en el canto al principio;
     · superar un muro bajo (vault): una mano apoyada en lo alto.
   Capturas de lado en docs/m14/escalada/.  Uso: servidor en :8010 (o PORT) y  node tools/test-m14-escalada.mjs */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = process.env.PORT || 8010;
const OUT = process.env.OUT || 'docs/m14/escalada';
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
await page.evaluate(() => {
  const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1000; g.isNight = false;
  for (const o of g.grievers) o.sleep?.();
  window.requestAnimationFrame = () => 0;   // el bucle del juego se para: los fotogramas los da la prueba
});
await new Promise((r) => setTimeout(r, 300));
await page.waitForFunction(() => window.__maze.game.renderer.charGroup.userData.tripo?.cuerpo, { timeout: 60000 }).catch(() => {});

const res = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world, p = g.player, inp = g.input, R = g.renderer, L = w.pk;
  const shots = [];
  const frame = (o = {}) => {
    for (const k in inp.press) inp.press[k] = false;
    inp.keys?.clear?.();
    inp.moveX = o.mx || 0; inp.moveY = o.my || 0; inp.run = false;
    if (o.jump) inp.press.jump = true;
    if (o.crouch) inp.press.crouch = true;
    p.update(1 / 30, inp, g); g.time += 1 / 30; R._lastT = performance.now() - 1000 / 30; R.render?.(g, 1 / 30);   // fotogramas de 30 FPS también para el reloj del render
  };
  const reset = (x, y, dir) => {
    p.x = x; p.y = y; p.floor = 0; p.dir = dir; p.body = dir; p.z = 0; p.vz = 0; p.vx = p.vy = 0; p.crouch = false; p.resting = null;
    p.mv.st = 'ground'; p.mv.t = 0; p.mv.landT = 0; p.mv.buf = 0; p.mv.cd = 0; p.mv.act = null; p.pitch = 0;
    p.stamina = p.maxStamina = 1e6; p.health = p.maxHealth; p.dodge = null; p.atk = null; R._pzVis = null;
    for (let i = 0; i < 30; i++) { if (R.pk3d) R.pk3d.t = 0; frame(); }   // la capa de parkour se construye por cercanía cada 0,5 s de reloj: aquí, en cada fotograma
  };
  const free = (x, y, z) => { const prev = w.pkCtx; w.pkCtx = { who: 'player', z, crouch: false }; const okk = !w.circleBlocked(0, x, y, p.radius); w.pkCtx = prev; return okk; };
  const spot = (act, filter) => {
    for (const ft of L.feats) {
      if (ft.f !== 0 || (filter && !filter(ft))) continue;
      const cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2;
      for (const [nx, ny] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const x = nx ? (nx < 0 ? ft.x0 - 0.9 : ft.x1 + 0.9) : cx, y = ny ? (ny < 0 ? ft.y0 - 0.9 : ft.y1 + 0.9) : cy;
        if (!free(x, y, 0) || L.groundAt(0, x, y, 0) > 0.05) continue;
        const r = L.probe(0, x, y, -nx, -ny, 0, free);
        if (r && r.act === act) return { x, y, dir: Math.atan2(-ny, -nx), h: ft.h, style: ft.style };
      }
    }
    return null;
  };
  const u = () => R.charGroup.userData;
  const mano = (s) => { const b = u()._trepL?.[s + 'h']?.c; return b ? b.getWorldPosition(new b.position.constructor()) : null; };
  const side = (name, lado = 1) => {
    const cam = R.camera.clone(), P = R.charGroup.position, by = p.body ?? p.dir;
    const fx = Math.cos(by), fz = Math.sin(by);
    // de lado y un poco atrás, a la altura del pecho
    cam.position.set(P.x - lado * fz * 3.4 - fx * 1.2, P.y + 1.4, P.z + lado * fx * 3.4 - fz * 1.2); cam.lookAt(P.x, P.y + 1.1, P.z);
    cam.fov = 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    R.renderer.render(R.scene, cam); shots.push([name, R.renderer.domElement.toDataURL('image/jpeg', 0.85)]);
  };
  const out = {};

  // ---------------- trepar
  {
    const s = spot('climb');
    if (s) {
      reset(s.x, s.y, s.dir);
      frame({ my: -1, jump: true });
      const sts = new Set(), errIK = [], pared = [], slip = [], seq = [];
      let prev = null, lastC = 0, shot = 0;
      for (let i = 0; i < 260; i++) {
        frame({ my: -1 });
        sts.add(p.mv.st);
        const T = u().trepa;
        if (p.mv.st === 'climb' && T?.st === 'climb' && p.mv.t > 0.45) {
          for (const m of T.manos.concat(T.pies)) errIK.push(m.d);
          for (const m of T.manos) if (!m.mov) pared.push(m.pared);
          const now = { l: mano('l'), r: mano('r') };
          const S = u()._trep;
          if (prev) for (const k of ['l', 'r']) if (!S.limbs[k + 'h'].mov && !prev.mov[k]) slip.push(now[k].distanceTo(prev[k]));
          prev = { ...now, mov: { l: !!S.limbs.lh.mov, r: !!S.limbs.rh.mov } };
          if (T.cambios > lastC) { seq.push(S.last); lastC = T.cambios; }
          if ((i === 30 || i === 45 || i === 60) && shot < 3) { side(`trepar-${++shot}`); }
        }
        if (p.mv.st === 'ground' && (p.z || 0) > 0.5) break;
      }
      errIK.sort((a, b) => a - b); slip.sort((a, b) => a - b); pared.sort((a, b) => a - b);
      let alterna = 0; for (let i = 1; i < seq.length; i++) if (seq[i] !== seq[i - 1]) alterna++;
      out.climb = { h: s.h, style: s.style, z: +(p.z || 0).toFixed(2), estados: [...sts].join('>'),
        ikMed: errIK[errIK.length >> 1], ikP95: errIK[Math.floor(errIK.length * 0.95)], n: errIK.length,
        paredMin: pared[0], paredMax: pared.at(-1), resbalaMax: slip.at(-1) ?? null, resbalaP95: slip[Math.floor(slip.length * 0.95)] ?? null,
        cambios: seq.length, alternos: alterna, seq: seq.join(" ") };
    }
  }
  // ---------------- colgarse y subir el borde
  {
    const s = spot('hang');
    if (s) {
      reset(s.x, s.y, s.dir);
      frame({ my: -1, jump: true });
      const canto = []; let shotH = false, sts = new Set();
      for (let i = 0; i < 40; i++) {
        frame();
        sts.add(p.mv.st);
        if (p.mv.st === 'hang' && p.mv.t > 0.45) {
          for (const k of ['l', 'r']) canto.push(Math.abs(mano(k).y - (s.h + 0.03)));
          if (!shotH) { side('colgado'); shotH = true; }
        }
      }
      let shotU = 0;
      for (let i = 0; i < 60; i++) { frame({ my: -1 }); sts.add(p.mv.st); if (p.mv.st === 'ledgeUp' && p.mv.t > 0.25 && !shotU++) side('subir-borde'); if (p.mv.st === 'ground') break; }
      canto.sort((a, b) => a - b);
      out.hang = { h: s.h, estados: [...sts].join('>'), z: +(p.z || 0).toFixed(2), cantoMed: canto[canto.length >> 1], cantoMax: canto.at(-1), n: canto.length };
    }
  }
  // ---------------- subir a una plataforma
  {
    const s = spot('mantle');
    if (s) {
      reset(s.x, s.y, s.dir);
      frame({ my: -1, jump: true });
      const canto = []; let sh = false, sts = new Set();
      for (let i = 0; i < 40; i++) {
        frame();
        sts.add(p.mv.st);
        const k = p.mv.dur ? p.mv.t / p.mv.dur : 0;
        if (p.mv.st === 'mantle' && k > 0.15 && k < 0.4) { for (const s2 of ['l', 'r']) canto.push(Math.abs(mano(s2).y - (s.h + 0.03))); if (!sh) { side('plataforma'); sh = true; } }
        if (p.mv.st === 'ground' && i > 3) break;
      }
      canto.sort((a, b) => a - b);
      out.mantle = { h: s.h, estados: [...sts].join('>'), z: +(p.z || 0).toFixed(2), cantoMed: canto[canto.length >> 1], cantoMax: canto.at(-1), n: canto.length };
    }
  }
  // ---------------- superar un muro bajo
  {
    const s = spot('vault');
    if (s) {
      reset(s.x, s.y, s.dir);
      frame({ my: -1, jump: true });
      let apoyo = 0, dMin = 9, sh = false, sts = new Set();
      for (let i = 0; i < 40; i++) {
        frame({ my: -1 });
        sts.add(p.mv.st);
        const T = u().trepa;
        if (p.mv.st === 'vault' && T?.apoyo > 0.6) {
          apoyo = Math.max(apoyo, T.apoyo);
          const A = u()._trep?.apoyo; if (A) dMin = Math.min(dMin, mano('l').distanceTo(A));
          if (!sh) { side('superar', -1); sh = true; }
        }
        if (p.mv.st === 'ground' && i > 3) break;
      }
      out.vault = { h: s.h, estados: [...sts].join('>'), apoyo: +apoyo.toFixed(2), manoEnLoAlto: +dMin.toFixed(3) };
    }
  }
  out.shots = shots;
  return out;
});
for (const [n, d] of res.shots) writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
delete res.shots;
console.log(JSON.stringify(res, null, 1));
const c = res.climb, h = res.hang, m = res.mantle, v = res.vault;
ok(c && c.estados.includes('climb') && c.z > c.h - 0.2, 'trepar: sube la cara escalable hasta coronarla', c && { z: c.z, h: c.h, estados: c.estados });
ok(c && c.ikP95 < 0.06, 'trepar: manos y pies llegan a su asidero (error de IK p95 < 6 cm)', c && { med: c.ikMed, p95: c.ikP95, n: c.n });
ok(c && c.paredMin > -0.03 && c.paredMax < 0.12, 'trepar: las manos que sujetan están sobre la pared (ni dentro ni en el aire)', c && [c.paredMin, c.paredMax]);
ok(c && c.resbalaP95 !== null && c.resbalaP95 < 0.01, 'trepar: la mano que sujeta no resbala (p95 < 1 cm por fotograma)', c && { p95: c.resbalaP95, max: c.resbalaMax });
ok(c && c.cambios >= 6 && c.alternos >= c.cambios * 0.7, 'trepar: cambia de asidero por turnos (mano izq. + pie der. / mano der. + pie izq.)', c && { cambios: c.cambios, alternos: c.alternos });
ok(h && h.n > 0 && h.cantoMax < 0.06, 'colgado: las dos manos en el canto', h);
ok(h && h.estados.includes('ledgeUp') && Math.abs(h.z - h.h) < 0.1, 'colgado: sube el borde y queda encima', h && { z: h.z, h: h.h });
ok(m && m.n > 0 && m.cantoMed < 0.08, 'plataforma: las manos se apoyan en el canto al subir', m);
ok(v && v.apoyo > 0.6 && v.manoEnLoAlto < 0.08, 'muro bajo: una mano se apoya en lo alto al superarlo', v);
ok(!errors.length, 'sin errores de JavaScript', errors.slice(0, 3));
await browser.close();
console.log(bad ? `escalada: ${bad} FALLAS` : `escalada: TODO OK (${okN})`);
process.exit(bad ? 1 : 0);
