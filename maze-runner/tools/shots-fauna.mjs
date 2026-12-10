/* Misión 6B, parte 1 — capturas de las especies en el juego: un encuentro de cada tipo
   (manada, pasto, durmiente, guarida, cofre vigilado, emboscada, carroña) y un alijo.
   Uso: node tools/shots-fauna.mjs  (servidor en :8010) → _tmp/fauna_<tipo>_<especie>.png
   NIGHT=1 para hacerlas de noche. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const OUT = '_tmp'; fs.mkdirSync(OUT, { recursive: true });
const NIGHT = !!process.env.NIGHT;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Fauna'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = g.player.maxHealth = 1e6; g.graceTime = -1; });
await wait(1500);

const plan = await page.evaluate(() => {
  const P = window.__maze.game.world.pop, seen = new Set(), out = [];
  const want = ['manada', 'pasto', 'durmiente', 'guarida', 'cofre', 'emboscada', 'carrona'];
  for (const t of want) for (const e of P.encounters) {
    if (e.type !== t || seen.has(e.spec + t)) continue;
    seen.add(e.spec + t); out.push({ t, spec: e.spec, i: P.encounters.indexOf(e) });
    if (out.filter((o) => o.t === t).length >= 2) break;
  }
  return out;
});

const shots = [];
for (const it of plan) {
  const info = await page.evaluate((i, night) => {
    const g = window.__maze.game, w = g.world, p = g.player, X = g.wx, e = w.pop.encounters[i];
    g.isNight = night; g.cycleT = night ? g.dayLen + 40 : 250;
    X._creatures = () => {};
    const mem = g.grievers.filter((x) => (e.members || []).includes(x.cid));
    for (const o of g.grievers) if (!mem.includes(o) && !o.dormant) { o.sleep(); if (o.sid) o.parked = true; }
    for (const c of mem) { if (c.parked || c.dormant) X._unpark(c); c.dead = false; c.hp = c.maxHp; c.x = c.home.x; c.y = c.home.y; c.state = 0; c.atk = null; c.retreatT = 0; c.warnT = 0; c.wakeT = 0; c.actHold = 0; }
    const LQ = e.type === 'guarida' && mem[0]?.lair ? w.pop.lairs.find((l) => l.id === mem[0].lair) : null;
    const tx = LQ ? LQ.x : e.x, ty = LQ ? LQ.y : e.y;
    let best = null;
    for (let r = 5; r <= 10; r += 0.5) for (let a = 0; a < 6.28; a += 0.15) {
      const x = tx + Math.cos(a) * r, y = ty + Math.sin(a) * r;
      if (w.circleBlocked(e.floor, x, y, 0.9) || !w.hasLineOfSight(e.floor, x, y, tx, ty, 12)) continue;
      const sc = -Math.abs(r - 7);
      if (!best || sc > best.sc) best = { x, y, sc };
    }
    if (!best) return { skip: true };
    p.floor = e.floor; p.x = best.x; p.y = best.y; p.vx = p.vy = 0; p.pitch = -0.22; p.crouch = true; p.moving = false;
    p.dir = Math.atan2(ty - best.y, tx - best.x);
    for (const c of mem) c.attackCd = 99;
    g.fauna.t = 0; g.fauna.update(0.3);
    return { n: mem.length, region: w.regionAt(e.floor, tx, ty), act: mem.map((c) => c.act + (c.sleeping ? '·z' : '') + (c.stone ? '·piedra' : '')).join(' ') };
  }, it.i, NIGHT);
  if (info.skip) { console.log('   (sin sitio)', it.t, it.spec); continue; }
  await wait(2600);
  // que no se lancen a por ti durante la foto (sin tocar su pose)
  await page.evaluate(() => { const g = window.__maze.game; g.graceTime = g.time + 999; });
  await wait(600);
  const name = `fauna_${it.t}_${it.spec}${NIGHT ? '_noche' : ''}`;
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.evaluate(() => { window.__maze.game.graceTime = -1; });
  shots.push(name); console.log('📷', name, JSON.stringify(info));
}
// un alijo de callejón
{
  const ok = await page.evaluate(() => {
    const g = window.__maze.game, w = g.world, p = g.player, st = w.pop.stashes.find((s) => s.floor === 0) || w.pop.stashes[0];
    for (let r = 2.5; r <= 4.5; r += 0.5) for (let a = 0; a < 6.28; a += 0.2) {
      const x = st.x + Math.cos(a) * r, y = st.y + Math.sin(a) * r;
      if (w.circleBlocked(st.floor, x, y, 0.9) || !w.hasLineOfSight(st.floor, x, y, st.x, st.y, 6)) continue;
      p.floor = st.floor; p.x = x; p.y = y; p.dir = Math.atan2(st.y - y, st.x - x); p.pitch = -0.35; return st.look;
    }
    return null;
  });
  if (ok) { await wait(2500); await page.screenshot({ path: `${OUT}/fauna_alijo.png` }); shots.push('fauna_alijo'); }
}
console.log(shots.length, 'capturas', errors.length ? 'ERRORES: ' + errors.slice(0, 3).join(' | ') : 'sin errores');
await browser.close();
