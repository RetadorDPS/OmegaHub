/* Medida de la vista del Sector 3 en la partida real: recorridos de 90 s de juego (30 fotogramas/s) por las seis zonas.
   PORT=8070 [SEMILLA=1234] [CAL=alto|bajo] [VUELTAS=3] [JSON_A=fichero.json] node tools/g2-s03/medida.mjs
   Qué mide: el coste de PROCESADOR (JavaScript) por fotograma de la vista y del fotograma entero SIN dibujar, y lo que se manda dibujar
   (llamadas, triángulos, texturas) en una muestra por segundo. Qué NO mide: la gráfica. Chrome sin pantalla con SwiftShader no es un móvil. */
import { writeFileSync } from 'node:fs';
import { abre } from './banco.mjs';
const SEED = +(process.env.SEMILLA || 1234), CAL = process.env.CAL || 'alto', N = +(process.env.VUELTAS || 3), t0 = Date.now();
const { browser, page, errores } = await abre({ w: 844, h: 390, seed: SEED, dpr: 1 }); const carga = (Date.now() - t0) / 1000;
await page.evaluate((cal) => { const g = window.__maze.game, R = g.renderer, B = R.g2; if (!B.view) B.sync(g); R.adaptive = false; R.setProfile(cal, { auto: false, adaptive: false }); g.isNight = false; g.dayFactor = 1; g.cycleT = 300; }, CAL);
const S = [];
for (let v = 0; v < N; v++) S.push(await page.evaluate((v) => {
  const g = window.__maze.game, R = g.renderer, B = R.g2, V = B.view, L = g.world.g2s03, p = g.player, real = R.renderer.render, nada = () => {}, A = ['avenue', 'galleries', 'arena', 'garden', 'crossing', 'shelter'].map((z) => V.layout.anchors.find((a) => a.id === z + '-foco')), U = [], F = [], C = [], T = [], X = [], W = [];
  let uv = 0; if (!V.__m) { V.__m = 1; const u = V.update; V.update = function (...a) { const t = performance.now(); const r = u.apply(this, a); window.__uv = performance.now() - t; return r; }; }
  for (let i = 0; i < 2700; i++) { const z = (i / 450) | 0, k = (i % 450) / 450, a = A[(z + v) % 6], an = k * 6.283 * 1.5, r = 1 + 4 * k; if (i % 450 === 0) { R._camPos = null; B._pos = null; } if (i % 15 === 0 || i % 450 === 0) { const s = L.safeSpot(a.x + Math.cos(an) * r, a.y + Math.sin(an) * r); window.__obj = s; if (i % 450 === 0) { p.x = s.x; p.y = s.y; } } const s = window.__obj, dx = s.x - p.x, dy = s.y - p.y, d = Math.hypot(dx, dy), q = Math.min(1, .13 / (d || 1)); p.x += dx * q; p.y += dy * q; p.floor = 0; p.z = 0; p.health = p.maxHealth; g.time += 1 / 30; g.state = 'play'; g.dayFactor = 1;
    R._lastT = performance.now() - 1000 / 30; const pinta = i % 90 === 89; R.renderer.render = pinta ? real : nada; const t = performance.now(); R.render(g, 1 / 30); const e = performance.now() - t; if (!pinta) { F.push(e); U.push(window.__uv); if (window.__uv > 8) W.push([i, +window.__uv.toFixed(1)]); } else { const I = R.renderer.info; C.push(I.render.calls); T.push(I.render.triangles); X.push(I.memory.textures); } }
  R.renderer.render = real; const q = (a, k) => +[...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * k))].toFixed(2), m = (a) => ({ mediana: q(a, .5), p95: q(a, .95), max: q(a, 1) }); return { vista_ms: m(U), fotograma_js_ms: m(F), llamadas: m(C), triangulos: m(T), texturas: m(X), tirones_vista: W, geometrias: R.renderer.info.memory.geometries };
}, v));
const r = { semilla: SEED, calidad: CAL, resolucion: '844x390@1', entorno: 'Chrome sin pantalla, SwiftShader (no es un móvil)', carga_en_frio_s: +carga.toFixed(1), vueltas: S, errores }; console.log(JSON.stringify(r, null, 1)); if (process.env.JSON_A) writeFileSync(process.env.JSON_A, JSON.stringify(r, null, 1)); await browser.close();
