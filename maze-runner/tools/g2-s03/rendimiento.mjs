/* G2 · Sector 3 · rendimiento en la PARTIDA REAL (CONTRATO §5).
   Por cada formato (16:9 y 20:9) y perfil (ligero = «bajo»/Rendimiento, alto = «alto»):
     · navegador con perfil de datos nuevo → caché fría: se mide la transferencia de la carga y del primer recorrido;
     · recorrido de 90 s de juego (2700 fotogramas a 1/30 s) con persecución (dos lobos detrás hasta el refugio),
       agua (vado y cascada del jardín) y jefe (pelea con el Guardián en la plaza): primero en frío y luego tres veces tras calentar;
     · cinco viajes Área ↔ Ciudadela y crecimiento de memoria (montón JS tras recolectar, geometrías, texturas, programas).
   El lienzo se dibuja a 0,06 de densidad (ver abajo). Cada fotograma es el del juego: game.update(1/30) + renderer.render(game) (el mismo par que el bucle real) y se cronometra
   el PROCESADOR (JavaScript) de ese par. Lo que tarda la gráfica no se puede medir aquí: Chrome sin pantalla usa SwiftShader
   (la gráfica emulada por procesador), que no es un móvil. Las cifras sirven para comparar, NO certifican FPS de un teléfono.
   Uso: PORT=8010 [SEMILLA=1234] [FORMATOS=16:9,20:9] [PERFILES=bajo,alto] [VUELTAS=3] [OUT=fichero.json] node tools/g2-s03/rendimiento.mjs */
import puppeteer from 'puppeteer-core';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const PORT = process.env.PORT || 8010, SEED = +(process.env.SEMILLA || 1234), N = +(process.env.VUELTAS || 3);
const FORMATOS = (process.env.FORMATOS || '16:9,20:9').split(','), PERFILES = (process.env.PERFILES || 'bajo,alto').split(',');
const ESC = +(process.env.ESCALA || 1);   // <1 sólo para comprobar la herramienta
const TAM = { '16:9': [1280, 720], '20:9': [1600, 720] };
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);

async function sesion(formato, perfil) {
  const [W, H] = TAM[formato], dir = mkdtempSync(join(tmpdir(), 'g2perf-'));
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', userDataDir: dir, protocolTimeout: 3600000,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', `--window-size=${W},${H}`] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable');
  let bytes = 0, reqs = 0; cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength || 0; reqs++; });
  const errores = []; page.on('pageerror', (e) => errores.push(e.message));
  await page.setRequestInterception(true);
  page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
  const tc = Date.now();
  await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 120000 });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'mateo'); document.getElementById('btnNewGame').click(); });
  await new Promise((r) => setTimeout(r, 400));
  await page.evaluate((s) => { window.__maze.ui.seedMode = 'manual'; document.getElementById('inpSeed').value = String(s); document.getElementById('btnStart').click(); }, SEED);
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 120000 });
  const carga = { s: +((Date.now() - tc) / 1000).toFixed(1), MB: +(bytes / 1048576).toFixed(2), peticiones: reqs };
  await page.evaluate(async (perfil, ESC) => {
    const g = window.__maze.game, R = g.renderer, w = g.world, L = w.g2s03, p = g.player;
    g.skipIntro(true); window.requestAnimationFrame = () => 0;                  // el bucle lo lleva la medida
    R.setProfile(perfil, { auto: false, adaptive: false }); R.adaptive = false;
    // se mide el PROCESADOR: el lienzo se dibuja diminuto para que SwiftShader no tarde segundos por fotograma rasterizando
    // (three.js hace igual todo su trabajo: recorte, orden, sombras, uniformes y llamadas de dibujo)
    R.renderer.setPixelRatio(0.06); R.renderer.setPixelRatio = () => {}; R.renderer.setSize(R._cssW || innerWidth, R._cssH || innerHeight, false);
    const { aplicaAccion } = await import('/src/g2/s03/view/enlace.js');
    const { PathFollower } = await import('/src/ai/nav.js');
    const A = (id) => L.anchors.find((a) => a.id === id), S = (a, z, dx = 0, dy = 0) => L.safeSpot(a.x + dx, a.y + dy, z) || a;
    const act = (a) => aplicaAccion(g.input, a);
    const M = window.__M = { F: [], calls: [], tris: [], pausas50: 0, pausas100: 0, skip: 0 };
    const frame = (medir = true) => {
      g.state = 'play'; p.health = p.maxHealth; p.stamina = Math.max(p.stamina, 40);
      const t = performance.now(); g.update(1 / 30); R._dt = 1 / 30; R.render(g); const e = performance.now() - t;
      if (!medir) return;
      if (M.skip > 0) { M.skip--; return; }
      M.F.push(e); if (e > 50) M.pausas50++; if (e > 100) M.pausas100++;
      if (M.F.length % 30 === 0) { M.calls.push(R.renderer.info.render.calls); M.tris.push(R.renderer.info.render.triangles); }
    };
    const stick = (ang) => { if (!p.camFree) p.dir = p.inRef = p._dirSeen = ang; const s = ang - p.dir; if (g.input.stickId !== 'g2') act({ id: 'move', phase: 'start', x: 0, y: 0 }); act({ id: 'move', phase: 'move', x: Math.sin(s), y: Math.cos(s) }); };
    const suelta = () => { act({ id: 'move', phase: 'end', x: 0, y: 0 }); };
    const pf = new PathFollower();
    const ir = (x, y, n, medir) => { for (let i = 0; i < n; i++) { const d = pf.steer(g.nav, { x: p.x, y: p.y, floor: 0 }, x, y, 1 / 30); if (Math.hypot(x - p.x, y - p.y) > 1.6 && d) stick(Math.atan2(d.y, d.x)); else suelta(); frame(medir); } suelta(); };
    const pon = (s) => { p.floor = 0; p.x = s.x; p.y = s.y; p.z = 0; pf.clear(); M.skip = 15; };   // 15 fotogramas tras saltar no cuentan (se cuentan aparte en «saltos»)
    const D = g.s03.director;
    // 90 s: persecución 30 s, agua 30 s, jefe 30 s
    window.__recorrido = (medir = true) => {
      g.cycleT = 60; g.updateCycle(0.01);
      // persecución: los lobos se despiertan detrás y el jugador corre al refugio
      const av = S(A('avenida.torno'), 'avenida'); pon(av);
      for (const id of ['lobo1', 'lobo2']) { const o = D.unit(id); if (o) { if (o.dead) { o.dead = false; o.hp = o.maxHp; } D._unpark(o, D._R(o), S(av, 'avenida', -4, 1)); o.target = p; } }
      const rf = S(A('refugio.hoguera'), 'refugio'); ir(rf.x, rf.y, Math.round(900 * ESC), medir);
      // agua: del vado a la cascada y vuelta
      const va = S(A('jardin.vado'), 'jardin'), ca = S(A('jardin.cascada'), 'jardin'); pon(va);
      for (let k = 0; k < 3; k++) { ir(ca.x, ca.y, Math.round(150 * ESC), medir); ir(va.x, va.y, Math.round(150 * ESC), medir); }
      // jefe: al Guardián con ataques mientras se mueve
      const gu = D.guardian(), pc = S(A('plaza.centro'), 'plaza', 5, 0); pon(pc);
      for (let i = 0; i < Math.round(900 * ESC); i++) {
        if (gu && !gu.dead) { const a = Math.atan2(gu.y - p.y, gu.x - p.x), d = Math.hypot(gu.x - p.x, gu.y - p.y); if (d > 2.2) stick(a); else suelta(); if (i % 15 === 0) act({ id: 'attack', phase: 'start' }); if (i % 15 === 3) act({ id: 'attack', phase: 'end' }); if (i % 90 === 45) act({ id: 'dodge', phase: 'start' }); if (i % 90 === 47) act({ id: 'dodge', phase: 'end' }); if (gu.hp < gu.maxHp * 0.3) gu.hp = gu.maxHp; }
        frame(medir);
      }
      suelta();
    };
    window.__resumen = () => {
      const q = (a, k) => { const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * k))].toFixed(2); };
      const info = R.renderer.info, r = { fotogramas: M.F.length, ms: { mediana: q(M.F, 0.5), p95: q(M.F, 0.95), p99: q(M.F, 0.99), max: q(M.F, 1) }, pausas_50ms: M.pausas50, pausas_100ms: M.pausas100,
        llamadas: { mediana: q(M.calls, 0.5), max: q(M.calls, 1) }, triangulos: { mediana: q(M.tris, 0.5), max: q(M.tris, 1) },
        texturas: info.memory.textures, geometrias: info.memory.geometries, programas: info.programs?.length || 0, montonMB: +((performance.memory?.usedJSHeapSize || 0) / 1048576).toFixed(1), perfil: R.profileName, vista: !!R.g2?.view, dentro: R.g2?.k };
      M.F = []; M.calls = []; M.tris = []; M.pausas50 = M.pausas100 = 0; return r;
    };
    // medio viaje: al Área ('fuera') o a la Ciudadela ('dentro'), 3 s de juego allí; la memoria la mide Node con DevTools tras recolectar
    window.__medio = (donde) => {
      const home = { x: w.spawn.x, y: w.spawn.y };
      let av = S(A('avenida.torno'), 'avenida');
      if (/^[0-9.]+,[0-9.]+$/.test(window.__DEST || '')) { const [x, y] = window.__DEST.split(',').map(Number); av = { x, y }; }
      pon(donde === 'fuera' ? home : av); for (let i = 0; i < 90; i++) frame(false);
      const i = R.renderer.info.memory; return { geometrias: i.geometries, texturas: i.textures, programas: R.renderer.info.programs?.length || 0, vista: !!R.g2?.view };
    };
  }, perfil, ESC);
  // frío: el primer recorrido (compila sombreadores, carga texturas)
  const b0 = bytes;
  await page.evaluate(() => window.__recorrido(true)); const frio = await page.evaluate(() => window.__resumen());
  frio.transferenciaMB = +((bytes - b0) / 1048576).toFixed(2);
  log(formato, perfil, 'frío', JSON.stringify(frio.ms), frio.transferenciaMB + ' MB');
  // calentamiento + tres recorridos
  await page.evaluate(() => { window.__recorrido(false); });
  const calientes = [];
  for (let v = 0; v < N; v++) {
    const b1 = bytes; await page.evaluate(() => window.__recorrido(true)); const r = await page.evaluate(() => window.__resumen()); r.transferenciaMB = +((bytes - b1) / 1048576).toFixed(2); calientes.push(r);
    log(formato, perfil, 'caliente', v + 1, JSON.stringify(r.ms), 'pausas>50', r.pausas_50ms, 'llamadas', r.llamadas.mediana, 'tri', r.triangulos.mediana);
  }
  if (process.env.DESTINO) await page.evaluate((d) => { window.__DEST = d; }, process.env.DESTINO);
  if (process.env.PRE) await page.evaluate((c) => (0, eval)(c), process.env.PRE);   // sólo para aislar fugas: código que se ejecuta antes de los viajes
  const mem = async (donde) => { const r = await page.evaluate((d) => window.__medio(d), donde); await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'); return { montonMB: +(h.usedSize / 1048576).toFixed(2), ...r }; };
  await cdp.send('HeapProfiler.enable');
  const viajes = []; const NV = +(process.env.VIAJES || 5);
  for (let k = 0; k <= NV; k++) { const fuera = await mem('fuera'); if (k === NV) { viajes.push({ viaje: k, fuera }); break; } viajes.push({ viaje: k, fuera, dentro: await mem('dentro') }); }
  if (process.env.VER_VIAJES) for (const v of viajes) console.log(JSON.stringify(v));
  log(formato, perfil, 'viajes', JSON.stringify(viajes[0].fuera), '→', JSON.stringify(viajes[viajes.length - 1].fuera));
  await browser.close(); rmSync(dir, { recursive: true, force: true });
  return { formato, ventana: [W, H], perfil, carga_frio: carga, frio, calientes, viajes, errores: [...new Set(errores)].slice(0, 5) };
}

const res = [];
for (const f of FORMATOS) for (const pr of PERFILES) res.push(await sesion(f, pr));
const out = { semilla: SEED, entorno: 'Chrome sin pantalla + SwiftShader en contenedor (NO es un móvil; la gráfica no se mide)', fecha: new Date().toISOString(), metas_p95_ms: { ligero: 33.3, alto: 16.7 }, sesiones: res };
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify(res.map((s) => ({ f: s.formato, p: s.perfil, frio: s.frio.ms, p95: s.calientes.map((c) => c.ms.p95), carga: s.carga_frio, crece: { monton: +(s.viajes.at(-1).fuera.montonMB - s.viajes[0].fuera.montonMB).toFixed(1), geo: s.viajes.at(-1).fuera.geometrias - s.viajes[0].fuera.geometrias, tex: s.viajes.at(-1).fuera.texturas - s.viajes[0].fuera.texturas } }))));
