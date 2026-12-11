/* Misión 3 — navegación de las criaturas en la expansión (Chrome sin
   cabeza, juego real; los pasos de juego son deterministas a 30 Hz).
   Para cada sector con fauna, de noche y con el corredor en su centro:
   · ninguna criatura activa está nunca dentro de un muro (círculo 0,3);
   · las que cazan se acercan al corredor (no se quedan clavadas);
   · nunca hay más de MAX_ACTIVE (16 plazas, M6B-1) activas a la vez;
   · cuando el corredor se va lejos, ninguna le sigue indefinidamente: o
     vuelve a su sector (correa) o se aparca.
   Uso: node tools/test-xnav.mjs   (servidor en :8010) */
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], protocolTimeout: 900000 });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 640, height: 360 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Nav'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = 1e6; });
await new Promise((r) => setTimeout(r, 1000));

const R = await page.evaluate(async () => {
  // M6B-1: las especies que descansan, duermen, pastan, huyen, guardan o no se
  // mueven (bejín) tienen su propia prueba (test-species); aquí patrullan y cazan
  // las de antes y las especies depredadoras de noche
  const SP = await import('/src/data/species.js');
  const hunts = (x) => {
    if (!x.spec) return true;
    const P = SP.profileOf(x.spec, true), S = SP.SPECIES[x.spec];
    return !S.sessile && P.beh.includes('depredador') && !P.beh.some((b) => b === 'territorial' || b === 'guardian' || b === 'presa');
  };
  const g = window.__maze.game, w = g.world, p = g.player, X = g.wx;
  const tick = (n) => { for (let i = 0; i < n; i++) { p.health = 1e6; p.stamina = 100; g.update(1 / 30); } };
  const at = (x, y, f) => { p.floor = f; p.x = x; p.y = y; p.vx = p.vy = 0; };
  const free = (s) => { let best = null; for (let y = s.rect.y0; y < s.rect.y0 + s.rect.h; y += 2) for (let x = s.rect.x0; x < s.rect.x0 + s.rect.w; x += 2) { if (w.circleBlocked(s.floor, x + 0.5, y + 0.5, 0.6) || X.refugeAt(s.floor, x + 0.5, y + 0.5, 2)) continue; const d = Math.hypot(x - s.center.x, y - s.center.y); if (!best || d < best.d) best = { x: x + 0.5, y: y + 0.5, d }; } return best; };
  const xs = g.grievers.filter((x) => x.sid);
  const out = { sectors: [], maxActive: 0, inWall: [], followFar: [] };
  g.cycleT = g.dayLen + 5; g.isNight = true;
  for (const s of w.sectors) {
    if (!xs.some((x) => x.sid === s.id)) continue;
    const c = free(s);
    if (!c) { out.sectors.push({ id: s.id, error: 'sin suelo libre' }); continue; }
    at(c.x, c.y, s.floor);
    g.cycleT = g.dayLen + 5; g.isNight = true;
    tick(30);
    const mine = () => xs.filter((x) => x.sid === s.id && !x.parked && !x.dead);
    const pos0 = new Map(mine().map((x) => [x, [x.x, x.y]]));
    const path = new Map(), last = new Map(pos0);
    let walls = 0, frames = 0, sawChase = 0;
    const scan = () => {
      out.maxActive = Math.max(out.maxActive, X.active || 0);
      for (const x of xs) {
        if (x.parked || x.dead) continue;
        if (w.circleBlocked(x.floor, x.x, x.y, Math.min(0.3, (x.rad || 0.3) * 0.92 - 0.005))) {   // 6C: con la rata (radio 0,294) el círculo fijo de 0,3 era mayor que la propia criatura; bodies.js admite el 8 % del radio contra el muro al separar cuerpos (2 cm en la rata)
          walls++; if (out.inWall.length < 5) out.inWall.push({ id: x.cid, sp: x.spec || x.variant, rad: x.rad, x: +x.x.toFixed(2), y: +x.y.toFixed(2), f: x.floor, why: [w.isBlocked(x.floor, Math.floor(x.x), Math.floor(x.y)) ? 'celda' : '', w.bio?.blocked(x.floor, x.x, x.y, 0.25) ? 'bio' : '', w.pk?.blocked(x.floor, x.x, x.y, 0.25, w.pkCtx) ? 'pk' : ''].filter(Boolean).join('+') || 'borde' }); }
        if (x.sid !== s.id) continue;
        const l = last.get(x); if (l) path.set(x, (path.get(x) || 0) + Math.hypot(x.x - l[0], x.y - l[1]));
        last.set(x, [x.x, x.y]);
      }
    };
    // 1) 10 s de juego normal con el corredor quieto: patrullan (se mueven) y,
    //    si le perciben, cazan
    for (let k = 0; k < 300; k++) { tick(1); frames++; scan(); for (const x of mine()) if (x.state === 1) sawChase++; }
    const act = [...pos0.keys()].filter(hunts);
    const moved = act.filter((x) => (path.get(x) || 0) > 3).length;
    const hunted = new Set(act.filter((x) => x.state === 1)).size;
    // 2) caza forzada (como si le hubieran visto): ¿llegan hasta él por el laberinto?
    const chase = mine().filter(hunts);
    const d0 = new Map(chase.map((x) => [x, Math.hypot(x.x - p.x, x.y - p.y)]));
    const minD = new Map(), trav = new Map(), lastP = new Map(chase.map((x) => [x, [x.x, x.y]]));
    for (const x of chase) { x.state = 1; x.alertTimer = 30; x.aware = 1; x.lastX = p.x; x.lastY = p.y; }
    for (let k = 0; k < 600; k++) {
      for (const x of chase) if (!x.parked && !x.dead && x.state !== 1) { x.state = 1; x.alertTimer = 30; x.aware = 1; x.lastX = p.x; x.lastY = p.y; }
      tick(1); frames++; scan();
      for (const x of chase) if (!x.parked && !x.dead && x.floor === p.floor) minD.set(x, Math.min(minD.get(x) ?? 1e9, Math.hypot(x.x - p.x, x.y - p.y)));
      for (const x of chase) { const l = lastP.get(x); trav.set(x, (trav.get(x) || 0) + Math.hypot(x.x - l[0], x.y - l[1])); lastP.set(x, [x.x, x.y]); }
    }
    const reached = chase.filter((x) => (minD.get(x) ?? 1e9) < 4).length;
    // ¿existe de verdad un camino? (un portón o reja cerrada lo corta: entonces no llegar es lo correcto)
    const route = (x) => { g.nav.budget = 99; const r = g.nav.find(x.floor, x.x, x.y, p.x, p.y, { force: true, maxNodes: 30000 }); return r ? r.length : 0; };
    // atascada = ni llegó ni avanzó: en 10 s recorrió menos de 15 u (una que da
    // un rodeo largo por el laberinto o a la que la correa hace volver NO lo está)
    const stuck = chase.filter((x) => !x.parked && !x.dead && (minD.get(x) ?? 1e9) >= 4 && (trav.get(x) || 0) < 15).map((x) => ({ id: x.cid, trav: +(trav.get(x) || 0).toFixed(1), d0: +d0.get(x).toFixed(0), min: +(minD.get(x) ?? -1).toFixed(0), route: route(x), st: x.state, parked: !!x.parked, pf: x.pf?.path ? x.pf.path.length : null, pos: [+x.x.toFixed(1), +x.y.toFixed(1)], f: x.floor, pf0: p.floor, dorm: !!x.dormant, act: x.active }));
    const noRoute = chase.filter((x) => !route(x) && (minD.get(x) ?? 1e9) >= 4).length;
    const progressing = chase.filter((x) => (minD.get(x) ?? 1e9) >= 4 && (trav.get(x) || 0) >= 15).length;
    if (stuck.length) (out.stuck ||= []).push(...stuck);
    // el corredor se va al Área: nadie le sigue más allá de su correa
    at(w.spawn.x, w.spawn.y, 0);
    tick(600);
    const far = xs.filter((x) => x.sid === s.id && !x.parked && !x.dead).map((x) => {
      const r = w.sectorById.get(x.sid).rect;
      return Math.hypot(Math.max(r.x0 - x.x, 0, x.x - r.x0 - r.w), Math.max(r.y0 - x.y, 0, x.y - r.y0 - r.h));
    });
    const outside = far.filter((d) => d > 36 + 30).length;
    if (outside) out.followFar.push(s.id);
    out.sectors.push({ id: s.id, floor: s.floor, active: act.length, moved, hunted, chase: chase.length, reached, progressing, noRoute, stuck: stuck.length, inWall: walls, frames, beyondLeash: outside });
  }
  return out;
});
console.table(R.sectors);
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA ') + m); if (!c) fail++; };
const tested = R.sectors.filter((s) => !s.error);
ok(tested.length >= 10, `sectores con fauna probados: ${tested.length}`);
ok(tested.some((s) => s.active > 0), `de noche se despiertan criaturas (${tested.reduce((a, s) => a + s.active, 0)} en total)`);
ok(R.inWall.length === 0, `ninguna criatura dentro de un muro${R.inWall.length ? ': ' + JSON.stringify(R.inWall) : ''}`);
const sum = (k) => tested.reduce((a, s) => a + s[k], 0);
ok(sum('moved') >= sum('active') * 0.8, `patrullan: se mueven ${sum('moved')}/${sum('active')} (cazan por sí solas al percibirle: ${sum('hunted')})`);
console.log('atascadas:', JSON.stringify(R.stuck || []));
ok(sum('stuck') <= Math.max(1, Math.floor((sum('chase') - sum('noRoute')) * 0.05)), `en caza ninguna se queda atascada: ${sum('reached')} llegan hasta el corredor y ${sum('progressing')} siguen en camino (rodeos largos o vuelta por la correa) de ${sum('chase') - sum('noRoute')} con camino · atascadas ${sum('stuck')} (sin camino por portones cerrados: ${sum('noRoute')})${R.stuck?.length ? ' · ' + JSON.stringify(R.stuck.slice(0, 6)) : ''}`);
ok(sum('reached') >= (sum('chase') - sum('noRoute')) * 0.5, `más de la mitad llega en 10 s: ${sum('reached')}/${sum('chase') - sum('noRoute')}`);
ok(R.maxActive <= 16, `nunca más de 16 plazas activas (MAX_ACTIVE; las pequeñas, dormidas o de piedra cuentan media) — máximo ${R.maxActive}`);
ok(R.followFar.length === 0, `al irse el corredor, ninguna le sigue más allá de la correa${R.followFar.length ? ' (' + R.followFar.join(',') + ')' : ''}`);
ok(errors.length === 0, `sin errores de página (${errors.length})${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
console.log(fail ? `${fail} FALLOS` : 'OK — navegación de criaturas en la expansión');
process.exit(fail ? 1 : 0);
