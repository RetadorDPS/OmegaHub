/* Misión 4B — exploración de los biomas dentro del juego (navegador real,
   juego completo; los movimientos del jugador son teletransportes de prueba).
   Comprueba: capa determinista (secretos, tesoros, recursos, peligros e
   historia en los 5 biomas), cada tipo de secreto, cámara del tesoro (una
   sola vez, recompensas por dificultad), recolección y regeneración,
   inventario (usar, refinar y vender), mapa sin destripes, peligros con aviso
   y sin golpe de gracia injusto, criaturas por bioma, guardado → carga y que
   la Región 1 no cambia.
   Uso: node tools/test-explore.mjs   (servidor en :8010; BASE=… para otro) */
import puppeteer from 'puppeteer-core';
import { World } from '../src/world.js';
// ---------- 0) en Node: la capa es determinista y está en todas las semillas
// (EXP-01B.1: los espacios interiores de la R1 son una capa aparte aprobada:
//  sus secretos llevan el sector r01.s0N y sus casillas se excluyen)
const nodeRows = [];
for (const seed of [1, 7, 42, 1234, 31337]) {
  const a = new World(seed), b = new World(seed), L = a.ex;
  const sig = (w) => JSON.stringify([w.ex.secrets.map((q) => [q.id, q.kind, q.door]), w.ex.pois.map((q) => [q.id, q.kind, +q.x.toFixed(2), +q.y.toFixed(2)]), w.ex.hazards.map((h) => h.id)]);
  nodeRows.push({ seed, same: sig(a) === sig(b), secrets: L.secrets.length, biomes: new Set(L.secrets.map((x) => (a.sectorById.get(x.sid) || a.hollows?._r1s?.find((q) => q.id === x.sid))?.def?.biome)).size, rare: L.pois.filter((q) => q.kind === 'rare').length, haz: L.hazards.length });
}
World.noExplore = true; const plain = new World(42); World.noExplore = false; const withEx = new World(42);
const r1Same = (() => { const R = withEx.r1; for (let f = 0; f < 2; f++) for (let y = 0; y < R.y1; y++) for (let x = 0; x < R.x1; x++) { const i = y * withEx.W + x; if (plain.grid[f][i] !== withEx.grid[f][i] && !withEx.r1Hollow?.cells.has(f * 1e7 + i)) return false; } return true; })();
const BASE = process.env.BASE || 'http://localhost:8010/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); if (m.type() === 'warning' && /drawMap/.test(m.text())) errors.push('warn: ' + m.text()); });
await page.setViewport({ width: 640, height: 360 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Exploradora'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = g.player.maxHealth; });
await new Promise((r) => setTimeout(r, 1000));

let okN = 0, bad = 0;
const ok = (c, msg, d) => { console.log(`${c ? '✅' : '❌'} ${msg}${d !== undefined ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); c ? okN++ : bad++; };
ok(nodeRows.every((r) => r.same), 'misma semilla ⇒ misma capa de exploración (5 semillas)');
ok(nodeRows.every((r) => r.secrets >= 8 && r.biomes === 5 && r.rare >= 5 && r.haz >= 15), 'en cada semilla: secretos en los 5 biomas, raros y peligros', nodeRows.map((r) => `${r.seed}:${r.secrets}s/${r.rare}r/${r.haz}p`).join(' '));
ok(r1Same, 'la Región 1 es idéntica con y sin la capa de exploración');

const R = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world, p = g.player, D = g.disc, L = w.ex;
  const out = {};
  const tick = (n) => { for (let i = 0; i < n; i++) g.update(1 / 30); };
  const at = (x, y, f) => { p.floor = f; p.x = x; p.y = y; p.vx = p.vy = 0; };
  const isNightSet = (v) => { g.isNight = v; };
  // casilla libre más cercana a (x, y) dentro de r (para ponerse delante de algo)
  const near = (f, x, y, r = 2.4) => {
    let best = null;
    for (let yy = y - r; yy <= y + r; yy += 0.25) for (let xx = x - r; xx <= x + r; xx += 0.25) {
      const d = Math.hypot(xx - x, yy - y); if (d > r) continue;
      if (w.circleBlocked(f, xx, yy, 0.45)) continue;
      if (!best || d < best.d) best = { x: xx, y: yy, d };
    }
    return best;
  };
  const go = (q) => { const c = near(q.floor, q.x, q.y); if (!c) return false; at(c.x, c.y, q.floor); g.update(1 / 60); return true; };
  const use = (q) => (go(q) ? D.interact() : null);
  const gateOpen = (sec) => w.gates[sec.gate];
  const passable = (sec) => { const gt = gateOpen(sec); return !w.circleBlocked(sec.floor, gt.x + 3, gt.y + 3, 0.4); };
  const BIOMES = ['bosque', 'pantano', 'ruinas', 'cavernas', 'fortaleza'];
  // ningún Griever molesta mientras se prueban los mecanismos
  const calm = () => { for (const gr of g.grievers) if (!gr.guards) { gr.sleep?.(); gr.parked = true; } };
  p.maxHealth = p.health = 1000;

  // ---------- 1) capa
  out.layer = !!L;
  if (!L) return out;
  const bioOf = (sid) => w.sectorById.get(sid)?.def?.biome;
  out.secrets = L.secrets.length;
  out.secretKinds = [...new Set(L.secrets.map((s) => s.kind))];
  // EXP-01B.1: los espacios interiores de la R1 son otra capa (ids «r01.…»), no la M4B
  const notR1h = (q) => !String(q.id).startsWith('r01.') && !String(q.sid || '').startsWith('r01.');
  out.secretBiomes = [...new Set(L.secrets.filter(notR1h).map((s) => bioOf(s.sid)))];
  const kinds = {}; for (const q of L.pois) kinds[q.kind] = (kinds[q.kind] || 0) + 1;
  out.kinds = kinds;
  out.resBiomes = BIOMES.filter((b) => L.pois.some((q) => q.kind === 'resource' && q.biome === b));
  out.rareBiomes = BIOMES.filter((b) => L.pois.some((q) => q.kind === 'rare' && q.biome === b));
  out.hazards = L.hazards.length;
  out.hazKinds = [...new Set(L.hazards.map((h) => h.kind))];
  out.storyBiomes = BIOMES.filter((b) => L.pois.some((q) => q.biome === b && ['explorer', 'skeleton', 'camp', 'inscription'].includes(q.kind)));
  // ningún punto de la M4B en la Región 1 ni encima de otro
  const r1 = w.r1;
  out.inR1 = L.pois.filter((q) => notR1h(q) && q.floor === 0 && q.x < r1.x1 && q.y < r1.y1).length + L.hazards.filter((h) => notR1h(h) && h.floor === 0 && h.x < r1.x1 && h.y < r1.y1).length;
  let close = 0; for (let i = 0; i < L.pois.length; i++) for (let j = i + 1; j < L.pois.length; j++) { const a = L.pois[i], b = L.pois[j]; if (a.floor === b.floor && Math.hypot(a.x - b.x, a.y - b.y) < 0.9) close++; }
  out.overlap = close;
  // recursos/tesoros alcanzables (nada sale dentro de un muro)
  out.stuck = L.pois.filter((q) => !near(q.floor, q.x, q.y, 2.4)).map((q) => q.id);

  // ---------- 2) secretos: ocultos, cerrados y fuera del mapa hasta abrirlos
  const s0 = L.secrets[0];
  out.closed = L.secrets.every((s) => gateOpen(s).hidden && gateOpen(s).open === 0 && !passable(s));
  out.hiddenOnMap = L.secrets.every((s) => g.wx.hiddenDoorAt(s.floor, (gateOpen(s).y + 3) * w.W + gateOpen(s).x + 3));
  // el tesoro de dentro no se alcanza por la pared
  const v0 = L.pois.find((q) => q.secret === s0.id && (q.kind === 'vault' || q.kind === 'cache'));
  go(v0); out.vaultBeforeOpen = { hint: D.hint(), used: D.interact() };
  // los rayos del minimapa no atraviesan el muro secreto
  const trig0 = L.pois.find((q) => q.secret === s0.id && ['secret', 'mystery', 'blocked'].includes(q.kind));
  go(trig0); for (let k = 0; k < 8; k++) { p.dir = k * Math.PI / 4; g.minimap.reveal(g); }
  out.roomUnseen = s0.cells.every(([lx, ly]) => !g.minimap.seen[s0.floor][(ly * 6 + 3) * w.W + lx * 6 + 3]);

  // ---------- 3) cada tipo de secreto
  calm();
  out.kindsOpened = {};
  p.coins = 500;
  for (const kind of out.secretKinds) {
    const sec = L.secrets.find((s) => s.kind === kind);
    const res = { kind };
    const trig = L.pois.find((q) => q.secret === sec.id && ['secret', 'mystery', 'blocked'].includes(q.kind));
    go(trig); res.hint = D.hint();
    if (kind === 'piedra') {
      use(trig); res.trigAlone = !!D.st.done[sec.id];
      const mech = L.pois.find((q) => q.secret === sec.id && q.kind === 'mechanism');
      res.mech = !!mech; if (mech) { go(mech); res.mechHint = D.hint(); D.interact(); }
    } else if (kind === 'combinacion') {
      const sy = L.pois.filter((q) => q.secret === sec.id && q.kind === 'symbol');
      const insc = L.pois.find((q) => q.secret === sec.id && q.kind === 'inscription');
      res.symbols = sy.length; res.insc = !!insc && /primero/.test(insc.text);
      // orden equivocado: se reinicia
      const wrong = sy.find((q) => q.sym !== sec.order[0]);
      use(wrong); res.wrongReset = (D.st.sym[sec.id] || []).length === 0 && !D.st.done[sec.id];
      for (const s of sec.order) use(sy.find((q) => q.sym === s));
    } else if (kind === 'escombro') {
      p.level = 1; use(trig); res.lowLevel = !D.st.done[sec.id];
      p.level = 9; use(trig); p.level = 1;
    } else use(trig);
    res.done = !!D.st.done[sec.id];
    // los guardianes de las cámaras están despiertos y hieren de verdad, y una subida de nivel
    // recalcula la vida máxima (deshace el «1000»): sin esto, a veces el corredor moría aquí
    // y todo lo que venía después (peligros, pistas de oído) fallaba sin motivo
    p.maxHealth = p.health = 1000;
    tick(150);
    res.open = +gateOpen(sec).open.toFixed(2); res.passable = passable(sec); res.hidden = gateOpen(sec).hidden;
    res.savedGate = g.wx.state.gates[gateOpen(sec).id] === 1;
    out.kindsOpened[kind] = res;
  }
  // tras los mecanismos: una subida de nivel legítima recalcula la vida máxima (deshace el «1000»
  // de la prueba) y algún guardián despierto ha podido herir; antes de cualquier «await» (en el que
  // el bucle real del juego sigue corriendo) se vuelve al Área con la vida llena
  p.maxHealth = p.health = 1000; at(w.spawn.x, w.spawn.y, 0);

  // ---------- 4) tesoro: una sola vez y determinista
  const secT = L.secrets.find((s) => D.st.done[s.id] && L.pois.some((q) => q.secret === s.id && q.kind === 'vault')) || L.secrets.find((s) => D.st.done[s.id]);
  const tq = L.pois.find((q) => q.secret === secT.id && (q.kind === 'vault' || q.kind === 'cache'));
  for (const gr of g.grievers) if (gr.guards === tq.id) { gr.dead = true; }
  const before = JSON.stringify(p.mats), coins0 = p.coins;
  go(tq); out.vaultHint = D.hint();
  out.vaultOpened = D.interact();
  const after1 = JSON.stringify(p.mats), coins1 = p.coins;
  out.vaultGain = { mats: before !== after1, coins: coins1 - coins0, kind: tq.kind };
  out.vaultAgain = D.interact();
  out.vaultNoDup = JSON.stringify(p.mats) === after1 && p.coins === coins1;
  // misma semilla y dificultad ⇒ mismo botín (azar determinista)
  const rA = D._rng(tq, 'treasure').next(), rB = D._rng(tq, 'treasure').next();
  out.lootDeterministic = rA === rB;
  for (const gr of g.grievers) if (gr.guards === tq.id) gr.dead = false;

  // ---------- 5) recolección, regeneración e inventario
  const rs = L.pois.find((q) => q.kind === 'resource' && q.res === 'hierba') || L.pois.find((q) => q.kind === 'resource');
  const n0 = p.mats[rs.res] || 0;
  go(rs); out.resHint = D.hint();
  use(rs); out.gathered = (p.mats[rs.res] || 0) - n0;
  out.gatherAgain = use(rs);
  out.gatherNoDup = (p.mats[rs.res] || 0) - n0 === out.gathered;
  g.dayCount += 3; out.regen = !D.isTaken(rs); g.dayCount -= 3;
  // usar (hierba: cura) y refinar (mineral → hierro)
  p.mats.hierba = (p.mats.hierba || 0) + 1; p.maxHealth = 1000; p.health = 500;
  const h0 = p.health; const u = D.useResource('hierba'); out.useHeal = u && p.health > h0; out.useHealD = { u, h0, h1: p.health, max: p.maxHealth, n: p.mats.hierba };
  p.mats.mineral = 2; const fe0 = p.mats.hierro || 0;
  out.forge = D.useResource('mineral') && (p.mats.hierro || 0) === fe0 + 1 && p.mats.mineral === 0;
  // vender a Brann (valor > 0 y los recursos desaparecen)
  p.mats.madera = 3; const val = D.resourceValue(), c0 = p.coins;
  out.sell = { value: val, ok: D.sellAll() && p.coins === c0 + val && !(p.mats.madera > 0) };
  // el «await» deja correr el bucle real del juego: se espera en el Área, con la vida llena
  // (a veces una criatura despierta remataba al jugador junto al recurso y fallaban los peligros)
  at(w.spawn.x, w.spawn.y, 0); p.maxHealth = p.health = 1000; calm();
  out.shop = !!(window.__maze.game.camp && (await import('/src/camp.js')).SHOPS?.brann?.some?.((it) => it.id === 'sell_res'));

  // ---------- 6) peligros
  p.maxHealth = p.health = 1000; calm();
  const hz = (k) => L.hazards.find((h) => h.kind === k);
  const fango = hz('fango') || hz('zarzas');
  if (fango) { at(fango.x, fango.y, fango.floor); tick(12); out.slow = +D.slowAt().toFixed(2); out.slowPlayer = +p._slowK.toFixed(2); at(fango.x + 40, fango.y + 40, fango.floor); }
  // losas: avisan (crujido) y luego golpean; en Normal nunca rematan
  const los = hz('losas') || hz('derrumbe') || hz('saeteras');
  if (los) {
    out.trapKind = los.kind;
    g.difficulty = 'normal';
    p.maxHealth = 100; p.health = 4; p.invuln = 0;
    at(los.x, los.y, los.floor);
    // corriendo por encima (como haría el jugador): bucle de peligros con la carrera forzada
    for (let k = 0; k < 200; k++) { p.moving = true; p.running = p.sprinting = true; p.crouch = false; D._hazards(1 / 30); }
    p.running = p.sprinting = false;
    out.trapNotLethalNormal = p.health > 0 && !g.dead && g.state === 'play';
    out.trapKnown = D.st.haz[los.id] != null;
    // Pesadilla: con más del 40 % de vida un peligro no mata de un golpe
    g.difficulty = 'pesadilla'; p.maxHealth = 100; p.health = 45;
    D._hurt(500, los, false); out.nightmare45 = p.health;
    p.health = 10; D._hurt(500, los, false, true); out.nightmare10 = p.health;
    g.difficulty = 'normal';
    p.health = p.maxHealth = 1000;
  }
  // gas: visible (niebla) cerca
  const gas = hz('gas');
  if (gas) { at(gas.x, gas.y, gas.floor); tick(5); out.gasVis = D.gasVis > 0; }
  at(w.spawn.x, w.spawn.y, 0); tick(5);

  // ---------- 7) criaturas por bioma
  const guards = g.grievers.filter((x) => x.guards);
  out.guards = guards.length;
  g.difficulty = 'facil'; out.facilSleeps = guards.length ? D.guardSleeps(guards[0]) : null;
  g.difficulty = 'dificil'; out.dificilAwake = guards.length ? !D.guardSleeps(guards[0]) : null;
  g.difficulty = 'normal';
  // emboscada (bosque) y sumergidas (pantano): se prueba la regla con una criatura prestada
  {
    const secBy = (bio) => [...w.sectorById.values()].filter((s) => s.def?.biome === bio);
    // cualquiera viva y sin guardia (que esté despierta depende de la semilla, que es la fecha): se despierta mientras dura
    const cr = g.grievers.find((x) => x.sid && !x.dead && !x.guards);
    if (cr) {
      const keep = { sid: cr.sid, x: cr.x, y: cr.y, floor: cr.floor, variant: cr.variant, state: cr.state, ambush: cr.ambush, submerged: cr.submerged, dormant: cr.dormant };
      cr.dormant = false;
      const sb = secBy('bosque')[0];
      cr.sid = sb.id; cr.floor = sb.floor || 0; cr.x = sb.center.x + 0.5; cr.y = sb.center.y + 0.5; cr.variant = 'acechador'; cr.state = 0;
      p.floor = cr.floor; p.x = cr.x + 20; p.y = cr.y; isNightSet(false);
      D._creatures(); out.ambushFar = cr.ambush === true;
      p.x = cr.x + 3; D._creatures(); out.ambushNear = cr.ambush === false;
      // pantano: sobre agua (terreno 1) queda sumergida; en seco, no
      let wet = null, dry = null;
      for (const sp of secBy('pantano')) {
        const r = sp.rect, f = sp.floor || 0;
        for (let y = r.y0; y < r.y0 + r.h && !(wet && dry); y++) for (let x = r.x0; x < r.x0 + r.w; x++) {
          if (w.regionAt(f, x, y) !== sp.n || w.grid[f][y * w.W + x] !== 0) continue;
          const t = w.bio?.terrainAt?.(f, x + 0.5, y + 0.5);
          if (t === 1 && !wet) wet = { sp, x: x + 0.5, y: y + 0.5, f };
          if (t === 0 && !dry) dry = { sp, x: x + 0.5, y: y + 0.5, f };
        }
        if (wet && dry) break;
      }
      if (wet) {
        cr.sid = wet.sp.id; cr.floor = wet.f; cr.x = wet.x; cr.y = wet.y; cr.variant = 'comun'; cr.state = 0;
        p.floor = wet.f; p.x = wet.x + 20; p.y = wet.y; D._creatures(); out.subWet = cr.submerged === true;
        if (dry) { cr.x = dry.x; cr.y = dry.y; p.x = dry.x + 20; p.y = dry.y; D._creatures(); out.subDry = cr.submerged === false; }
      }
      Object.assign(cr, keep);
      cr.ambush = false; cr.submerged = false;
    }
    // actividad de día y de noche por bioma (radio de despertar de la expansión)
    const sb = secBy('bosque')[0];
    p.floor = sb.floor || 0; p.x = sb.center.x + 0.5; p.y = sb.center.y + 0.5;
    isNightSet(false); D._creatures(); const day = D.actMul;
    isNightSet(true); D._creatures(); const night = D.actMul;
    isNightSet(false); D._creatures();
    out.actMul = { day, night };
    at(w.spawn.x, w.spawn.y, 0);
  }
  // pistas de oído: junto a un secreto suenan de vez en cuando, nunca se acumulan
  {
    const a = g.audio, st = D.st;
    const q = L.pois.find((x) => (x.kind === 'secret' || x.kind === 'blocked') && ['grieta', 'agua', 'vegetacion', 'escombro'].includes(x.how) && !st.done[x.secret]);
    if (a && q) {
      const on = near(q.floor, q.x, q.y) || { x: q.x, y: q.y };
      at(on.x, on.y, q.floor);
      const keep = { noise: a.noise, tone: a.tone }; let calls = 0;
      a.noise = () => { calls++; }; a.tone = () => { calls += 1 / 3; };
      D._cueT = 0;
      for (let i = 0; i < 50; i++) D.update(0.4);      // 20 s de juego
      Object.assign(a, keep);
      out.cues = { how: q.how, cues: Math.round(calls * 10) / 10 };
      at(w.spawn.x, w.spawn.y, 0);
    }
  }

  // ---------- 8) mapa: dibuja sin errores y muestra lo descubierto
  let mapErr = null;
  try { const c = document.createElement('canvas'); c.width = c.height = 300; const ctx = c.getContext('2d'); D.drawMap(ctx, g, (x) => x * 0.3, (y) => y * 0.3, 0.3, g.minimap.seen[0], 0, true); } catch (e) { mapErr = String(e); }
  out.mapErr = mapErr;
  out.counts = D.counts();
  // la Región 1 no tiene nada de la M4B
  return out;
});
console.log(JSON.stringify({ kinds: R.kinds, secrets: R.secrets, secretKinds: R.secretKinds, hazards: R.hazards }, null, 0));
ok(R.layer, 'la capa de exploración existe');
ok(R.secrets >= 8, 'hay salas secretas', R.secrets);
ok(R.secretBiomes?.length === 5, 'secretos en los 5 biomas', R.secretBiomes);
ok(R.secretKinds?.length >= 4, 'varios tipos de secreto', R.secretKinds);
ok(R.resBiomes?.length === 5 && R.rareBiomes?.length === 5, 'recursos y raros en los 5 biomas', { res: R.resBiomes, rare: R.rareBiomes });
ok(R.hazards >= 15 && R.hazKinds.length >= 5, 'peligros de varios tipos', { n: R.hazards, k: R.hazKinds });
ok(R.storyBiomes?.length === 5, 'historia ambiental en los 5 biomas', R.storyBiomes);
ok(R.inR1 === 0, 'nada de la M4B en la Región 1', R.inR1);
ok(R.overlap === 0, 'ningún punto encima de otro', R.overlap);
ok(R.stuck?.length === 0, 'todo es alcanzable (nada dentro de un muro)', R.stuck?.slice(0, 5));
ok(R.closed, 'los secretos empiezan ocultos, cerrados e infranqueables');
ok(R.hiddenOnMap, 'el mapa pinta los muros secretos como muro');
ok(!R.vaultBeforeOpen.used && !R.vaultBeforeOpen.hint, 'el tesoro no se alcanza a través del muro', R.vaultBeforeOpen);
ok(R.roomUnseen, 'el minimapa no ve la sala secreta a través del muro');
for (const [k, r] of Object.entries(R.kindsOpened || {})) {
  const extra = k === 'piedra' ? !r.trigAlone && r.mech && !!r.mechHint : k === 'combinacion' ? r.symbols === 3 && r.insc && r.wrongReset : k === 'escombro' ? r.lowLevel : true;
  ok(r.done && r.open === 1 && r.passable && !r.hidden && r.savedGate && !!r.hint && extra, `secreto «${k}»: pista, mecanismo, se abre, se pasa y se guarda`, r);
}
ok(R.vaultOpened && R.vaultGain.mats && R.vaultGain.coins > 0, 'el tesoro da recompensas', R.vaultGain);
ok(!R.vaultAgain && R.vaultNoDup, 'el tesoro no se puede saquear dos veces');
ok(R.lootDeterministic, 'botín determinista (semilla, dificultad, id)');
ok(R.gathered > 0 && !R.gatherAgain && R.gatherNoDup && /recoger/.test(R.resHint), 'recolección: pista, se recoge una vez', { n: R.gathered, hint: R.resHint });
ok(R.regen, 'el recurso vuelve a crecer en unos días');
ok(R.useHeal, 'usar un recurso desde el inventario (hierba cura)', R.useHealD);
ok(R.forge, 'refinar recursos (mineral → hierro)');
ok(R.sell.value > 0 && R.sell.ok, 'vender recursos a Brann', R.sell);
ok(R.shop, 'Brann tiene el artículo «vender recursos»');
ok(R.slow < 1 && R.slowPlayer < 1, 'el fango/zarzas frenan al jugador', { k: R.slow, p: R.slowPlayer });
ok(R.trapNotLethalNormal && R.trapKnown, `trampa (${R.trapKind}): en Normal no remata y queda aprendida`);
ok(R.nightmare45 >= 1 && R.nightmare10 === 0, 'Pesadilla: un peligro no mata de un golpe con más del 40 % de vida (con menos, sí)', { a: R.nightmare45, b: R.nightmare10 });
if (R.gasVis !== undefined) ok(R.gasVis, 'el gas se ve (niebla)');
ok(R.guards > 0 && R.facilSleeps === true && R.dificilAwake === true, 'guardianes: duermen en Fácil, despiertos en Difícil', R.guards);
ok(R.ambushFar && R.ambushNear, 'bosque: el acechador espera quieto (emboscada) y sale al acercarte', { far: R.ambushFar, near: R.ambushNear });
ok(R.subWet && R.subDry !== false, 'pantano: en el agua la criatura queda sumergida; en seco, no', { wet: R.subWet, dry: R.subDry });
ok(R.actMul && R.actMul.day > 0 && R.actMul.night > 0 && R.actMul.day !== R.actMul.night, 'actividad de criaturas distinta de día y de noche (radio de despertar)', R.actMul);
if (R.cues) ok(R.cues.cues >= 1 && R.cues.cues <= 9, 'pistas de oído junto a un secreto: suenan, pero espaciadas (20 s de juego)', R.cues);
ok(!R.mapErr, 'el mapa de exploración se dibuja', R.mapErr);

// ---------- 9) guardado → carga (misma ruta que «Continuar»)
const S = await page.evaluate(async () => {
  const g = window.__maze.game;
  const { snapshot, restoreRun } = await import('/src/save.js');
  const snap = snapshot(g);
  const ex = JSON.parse(JSON.stringify(g.wx.state.ex));
  window.__snap = snap; window.__ex = ex;
  return { hasEx: !!snap.wx?.ex, done: Object.keys(ex.done).length, restore: typeof restoreRun };
});
ok(S.hasEx && S.done > 0, 'la exploración viaja en la partida guardada', S);
const L2 = await page.evaluate(async () => {
  const g = window.__maze.game;
  const { restoreRun } = await import('/src/save.js');
  await restoreRun(g, window.__snap);
  await new Promise((r) => setTimeout(r, 500));
  const ex = g.wx.state.ex, L = g.world.ex, before = window.__ex;
  const openSecs = L.secrets.filter((s) => before.done[s.id]);
  return {
    same: JSON.stringify(Object.keys(ex.done).sort()) === JSON.stringify(Object.keys(before.done).sort()),
    gatesOpen: openSecs.every((s) => !g.world.gates[s.gate].hidden && g.world.gates[s.gate].open === 1),
    closedStill: L.secrets.filter((s) => !before.done[s.id]).every((s) => g.world.gates[s.gate].hidden),
    taken: JSON.stringify(ex.taken) === JSON.stringify(before.taken),
    secrets: L.secrets.length,
  };
}).catch((e) => ({ err: String(e) }));
ok(L2.same && L2.gatesOpen && L2.closedStill && L2.taken, 'guardar → cargar: secretos abiertos, cerrados y recursos igual', L2);
ok(errors.length === 0, 'sin errores de JavaScript', errors.slice(0, 5));
console.log(`\n${okN} correctas, ${bad} fallidas`);
await browser.close();
process.exit(bad ? 1 : 0);
