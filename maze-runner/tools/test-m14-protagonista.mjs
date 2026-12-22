/* M14 §8 · Ningún protagonista ajeno durante la carga.
   Se retrasan a propósito los archivos de los personajes (actor_m/actor_f/anims y Mateo/Iria) y se muestrea
   cada 100 ms, desde que empieza la partida, qué se ve del protagonista:
     · procedural  → el personaje anterior a los actores con esqueleto (no debe verse nunca)
     · explorador  → el actor con esqueleto sin su cuerpo Tripo (no debe verse nunca)
     · cuerpo      → Mateo o Iria (lo único que puede verse)
   Casos: A) carga lenta de todo; B) partida guardada sin personaje (migración → Mateo, con su progreso);
          C) el archivo bueno falla y se queda el ligero; D) ensayo con «explorador» guardado → Mateo.
   Uso: servidor en :8010 y  node tools/test-m14-protagonista.mjs [carpeta de capturas] */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
const BASE = process.env.BASE || 'http://127.0.0.1:8010';
const OUT = process.argv[2] || `${tmpdir()}/m14-protagonista`;
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0;

async function abrir({ retraso = {}, falla = [] } = {}) {
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  page.on('request', async (r) => {
    const u = r.url();
    if (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(u)) return r.abort();
    if (falla.some((f) => u.includes(f))) return r.respond({ status: 404, body: 'no' });
    const d = Object.entries(retraso).find(([f]) => u.includes(f));
    if (d) await wait(d[1]);
    r.continue();
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  return { page, errors };
}
const muestrear = (page, ms) => page.evaluate(async (ms) => {
  const out = [];
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    await new Promise((r) => setTimeout(r, 100));
    const R = window.__maze.game.renderer, g = R?.charGroup, st = window.__maze.game.state;
    if (!g || st !== 'play') { out.push({ t: Math.round(performance.now() - t0), st }); continue; }
    let vis = 0, cuerpo = false, otros = 0;
    const visible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    g.traverse((o) => {
      if (!(o.isMesh) || !visible(o)) return;
      vis++;
      if (o.name?.startsWith('tripo01_')) cuerpo = true;
      else if (o.isSkinnedMesh) otros++;   // piel del explorador (ropa, cara, pelo)
    });
    const tipo = !g.visible || !vis ? 'nadie' : !g.userData.actor ? 'procedural' : cuerpo ? 'cuerpo' : otros ? 'explorador' : 'nadie';
    out.push({ t: Math.round(performance.now() - t0), tipo, intro: !!window.__maze.game.intro, k: g.userData.tripo?.k || null, op: g.userData.tripo?.cuerpo?.material?.opacity });
  }
  return out;
}, ms);
const resumen = (s) => {
  const c = {};
  for (const x of s) if (x.tipo) c[x.tipo] = (c[x.tipo] || 0) + 1;
  const primero = s.find((x) => x.tipo === 'cuerpo');
  const fundido = s.filter((x) => x.tipo === 'cuerpo' && x.op != null && x.op < 0.999).length;
  const libre = s.filter((x) => x.tipo === 'nadie' && !x.intro).length;   // sin nadie fuera de la introducción (la Caja)
  return { muestras: c, nadie_fuera_de_intro: libre, cuerpo_en_ms: primero?.t ?? null, k_final: s.at(-1)?.k, muestras_con_fundido: fundido };
};
async function empezar(page, personaje) {
  await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
  if (personaje) await page.evaluate((pj) => localStorage.setItem('mazerunner.personaje', pj), personaje);
  await wait(300);
  await page.evaluate(() => document.getElementById('btnNewGame').click());
  await wait(600);
  await page.evaluate(() => document.getElementById('btnStart').click());
}

/* A · carga lenta: actores 3 s, cuerpos 6 s */
{
  const { page, errors } = await abrir({ retraso: { 'actor_m.glb': 3000, 'actor_f.glb': 3000, 'anims.glb': 3000, 'tripo01/juego/Iria': 6000 } });
  await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'iria'); });
  await page.evaluate(() => document.getElementById('btnNewGame').click());
  await wait(400);
  await page.evaluate(() => document.getElementById('btnStart').click());
  const s = await muestrear(page, 60000);
  const r = resumen(s);
  const ok = !r.muestras.procedural && !r.muestras.explorador && !r.nadie_fuera_de_intro && r.cuerpo_en_ms != null && /^Iria/.test(r.k_final || '');
  if (!ok || errors.length) fail++;
  console.log('A carga lenta (Iria)', ok ? 'OK' : 'FALLA', JSON.stringify(r), errors.length ? errors : '');
  await page.screenshot({ path: `${OUT}/A-iria.png` });
  await page.close();
}

/* B · partida guardada sin personaje (anterior a M12): se migra a Mateo y conserva lo demás */
{
  const { page, errors } = await abrir({ retraso: { 'tripo01/juego/Mateo': 2500 } });
  await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'iria'); });
  await page.evaluate(() => document.getElementById('btnNewGame').click());
  await wait(400);
  await page.evaluate(() => document.getElementById('btnStart').click());
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 60000 });
  await wait(4000);
  // guardar, quitar el personaje del guardado (como una partida anterior a M12) y continuar
  const antes = await page.evaluate(async () => {
    const g = window.__maze.game, p = g.player;
    g.skipIntro?.(true);
    p.coins = 777;
    for (let i = 0; i < 100 && !g.saveNow(); i++) await new Promise((r) => setTimeout(r, 200));
    return { coins: p.coins, x: +p.x.toFixed(2), y: +p.y.toFixed(2), inv: (p.inventory || p.bag || []).length };
  });
  // con el juego cerrado (si no, el guardado automático vuelve a escribir el personaje): página neutra del mismo origen
  await page.goto(`${BASE}/manifest.webmanifest`, { waitUntil: 'load' });
  const quitado = await page.evaluate(() => {
    let n = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i), v = localStorage.getItem(k);
      if (!v || !v.includes('"personaje"')) continue;
      try { const d = JSON.parse(v); const walk = (o) => { if (o && typeof o === 'object') { if ('personaje' in o) { delete o.personaje; n++; } Object.values(o).forEach(walk); } }; walk(d); localStorage.setItem(k, JSON.stringify(d)); } catch { /* no es JSON */ }
    }
    localStorage.removeItem('mazerunner.personaje');
    return n;
  });
  await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
  await wait(500);
  const cont = await page.evaluate(() => { const b = document.getElementById('btnContinue'); if (b && !b.disabled && b.offsetParent) { b.click(); return true; } return false; });
  const s = await muestrear(page, 9000);
  const despues = await page.evaluate(() => { const p = window.__maze.game.player; return p && { coins: p.coins, x: +p.x.toFixed(2), y: +p.y.toFixed(2), inv: (p.inventory || p.bag || []).length, personaje: p.personaje }; });
  const r = resumen(s);
  const ok = cont && quitado > 0 && !r.muestras.procedural && !r.muestras.explorador && /^Mateo/.test(r.k_final || '') && despues?.personaje === 'mateo' && despues.coins === antes.coins && despues.inv === antes.inv;
  if (!ok || errors.length) fail++;
  console.log('B guardado sin personaje', ok ? 'OK' : 'FALLA', JSON.stringify({ cont, quitado, antes, despues, ...r }), errors.length ? errors : '');
  await page.screenshot({ path: `${OUT}/B-migrada.png` });
  await page.close();
}

/* C · el archivo de calidad alta falla: se queda la versión ligera (perfil «alto») */
{
  const { page, errors } = await abrir({ falla: ['tripo01/juego/Mateo.glb'] });
  await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'mateo'); });
  await page.evaluate(async () => { const m = await import('./src/tripo01.js'); m.calidadTripo('alto'); });
  await page.evaluate(() => document.getElementById('btnNewGame').click());
  await wait(400);
  await page.evaluate(() => document.getElementById('btnStart').click());
  const s = await muestrear(page, 60000);
  const r = resumen(s);
  const ok = !r.muestras.procedural && !r.muestras.explorador && !r.nadie_fuera_de_intro && r.k_final === 'Mateo-m';
  if (!ok || errors.length) fail++;
  console.log('C falla la buena → ligera', ok ? 'OK' : 'FALLA', JSON.stringify(r), errors.length ? errors : '');
  await page.close();
}

/* D · ensayo con «explorador» guardado de antes: se ve Mateo */
{
  const { page, errors } = await abrir();
  await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
  const r = await page.evaluate(async () => {
    localStorage.setItem('mazerunner.tripo01', JSON.stringify({ identidad: 'explorador', marea: false }));
    const m = await import('./src/tripo01.js');
    return { eleccion: m.leerEleccion(), ids: m.IDENTIDADES.map((x) => x[0]) };
  });
  const ok = r.eleccion.identidad === 'mateo' && !r.ids.includes('explorador');
  if (!ok || errors.length) fail++;
  console.log('D ensayo', ok ? 'OK' : 'FALLA', JSON.stringify(r), errors.length ? errors : '');
  await page.close();
}

await browser.close();
console.log(fail ? `M14 protagonista: ${fail} FALLAS` : 'M14 protagonista: TODO OK');
process.exit(fail ? 1 : 0);
