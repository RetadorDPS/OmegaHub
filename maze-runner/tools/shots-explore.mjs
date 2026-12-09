/* Misión 4B — capturas de la exploración (juego real, primera persona, de día).
   Pone al jugador a unos pasos de cada tipo de pieza, mirándola, y guarda
   docs/fase4/m4b/<nombre>.png. No es una prueba: sirve para revisar a ojo
   que las pistas se ven (sutiles) y que nada flota ni atraviesa un muro.
   Uso: [PROFILE=bajo] [OUT=carpeta] node tools/shots-explore.mjs [solo=nombre,…]   (servidor en :8010; BASE=…) */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8010/';
const OUT = process.env.OUT || 'docs/fase4/m4b';
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[2] ? new Set(process.argv[2].split(',')) : null;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 960, height: 540 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
// PROFILE=bajo|medio|alto|ultra: perfil fijo, sin adaptación automática (para comprobar la nitidez en «bajo»)
if (process.env.PROFILE) await page.evaluate((pr) => { const s = document.getElementById('selQuality'); if (s) { s.value = pr; s.dispatchEvent(new Event('change')); }
  const c = document.getElementById('chkGfxAdapt'); if (c) { c.checked = false; c.dispatchEvent(new Event('input')); } }, process.env.PROFILE);
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Capturas'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.renderer.setCameraMode('arms'); g.player.health = g.player.maxHealth = 1e6;
  // sin criaturas en las fotos: la expansión no despierta a nadie y todas duermen
  g.wx._creatures = () => {}; for (const o of g.grievers) { o.sleep?.(); o.parked = true; o.x = o.home?.x ?? o.x; o.y = o.home?.y ?? o.y; } });
await wait(2500);

// qué fotografiar: [nombre, filtro sobre la capa]
const targets = await page.evaluate(() => {
  const L = window.__maze.game.world.ex, out = [];
  const one = (name, f) => { const q = f(); if (q) out.push([name, q.id, L.hazards.includes(q)]); };
  const sec = (k) => L.secrets.find((s) => s.kind === k);
  for (const k of ['vegetacion', 'grieta', 'piedra', 'agua', 'combinacion', 'escombro']) one(`secreto_${k}`, () => { const s = sec(k); return s && L.pois.find((q) => q.secret === s.id && ['secret', 'mystery', 'blocked'].includes(q.kind)); });
  one('mecanismo', () => L.pois.find((q) => q.kind === 'mechanism'));
  one('simbolo', () => L.pois.find((q) => q.kind === 'symbol'));
  one('camara', () => L.pois.find((q) => q.kind === 'vault'));
  one('alijo', () => L.pois.find((q) => q.kind === 'cache'));
  for (const b of ['bosque', 'pantano', 'ruinas', 'cavernas', 'fortaleza']) { one(`recurso_${b}`, () => L.pois.find((q) => q.kind === 'resource' && q.biome === b)); one(`raro_${b}`, () => L.pois.find((q) => q.kind === 'rare' && q.biome === b)); }
  for (const k of ['explorer', 'skeleton', 'camp', 'inscription', 'altar']) one(k, () => L.pois.find((q) => q.kind === k && !q.secret));
  for (const k of ['fango', 'gas', 'zarzas', 'derrumbe', 'losas', 'resbalon', 'saeteras']) one(`peligro_${k}`, () => L.hazards.find((h) => h.kind === k));
  return out;
});
const shot = [];
for (const [name, id, hz] of targets) {
  if (only && !only.has(name)) continue;
  const info = await page.evaluate((id, hz, name) => {
    const g = window.__maze.game, w = g.world, p = g.player, L = w.ex, D = g.disc;
    const q = hz ? L.hazards.find((h) => h.id === id) : L.pois.find((x) => x.id === id);
    // tesoros: se abre la sala para poder verlos
    if (q.kind === 'vault' || q.kind === 'cache') { const s = L.secrets.find((x) => x.id === q.secret); if (s && !D.st.done[s.id]) D._openSecret(s, true); }
    // sitio a 3–6 u, con línea de visión, lo más lejos posible del muro
    let best = null;
    for (let r = 2.6; r <= 5; r += 0.4) for (let a = 0; a < 6.28; a += 0.2) {
      const x = q.x + Math.cos(a) * r, y = q.y + Math.sin(a) * r;
      if (w.circleBlocked(q.floor, x, y, 0.9)) continue;
      if (!w.hasLineOfSight(q.floor, x, y, q.x, q.y, 10)) continue;
      const sc = -Math.abs(r - 3.4);
      if (!best || sc > best.sc) best = { x, y, sc };
    }
    if (!best) return { name, skip: true };
    g.isNight = false; g.cycleT = 250;
    p.floor = q.floor; p.x = best.x; p.y = best.y; p.vx = p.vy = 0; p.pitch = -0.32;
    p.dir = Math.atan2(q.y - best.y, q.x - best.x);
    for (const o of g.grievers) { o.attackCd = 99; if (!o.parked) { o.sleep?.(); o.parked = true; } }
    return { name, kind: q.kind, biome: q.biome, floor: q.floor };
  }, id, hz, name);
  if (info.skip) { console.log('   (sin sitio)', name); continue; }
  // espera a que el bloque haya construido la pieza (se hacen dentro de un presupuesto por fotograma)
  for (let k = 0; k < 40; k++) {
    const built = await page.evaluate((id) => { const S = window.__maze.game.renderer.stream; if (!S) return true; for (const [, L] of S.loaded) if (L.props.some((o) => o.userData.exP?.id === id)) return true; return false; }, id);
    if (built) break;
    await wait(500);
  }
  await wait(1500);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  shot.push(name);
  console.log('📷', name, JSON.stringify(info));
}
console.log(`\n${shot.length} capturas en ${OUT}${errors.length ? ` · errores JS: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close();
process.exit(errors.length ? 1 : 0);
