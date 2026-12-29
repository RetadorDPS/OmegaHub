/* G2 · Sector 3 · vida, élites y Guardián de la Brecha (navegador, juego real).
   Elenco (≥ 10 tipos, cada uno en su ambiente, fuera del refugio y de la piedra, mismo sitio con la misma semilla),
   nada aparece a la vista, nunca dos élites a la vez, ronda nocturna distinta cada noche, embestida del minotauro
   contra la piedra, licántropo por el flanco, refugio sin persecución, Rastro de confianza del ciervo,
   y el Guardián: despertar, avisos 0,85–1,3 s con su forma, abanico, línea trabada, tirón, combo con pausa < 45 %,
   huida y vuelta a su sitio, muerte del jugador, victoria (Reja del Retorno, torno, pieza única en la mochila una sola vez),
   Custodio y Verdugo intactos, y guardar/continuar sin duplicar.
   Uso: servidor en :PORT (8010) y node tools/g2-s03/test-vida.mjs [semilla] */
import puppeteer from 'puppeteer-core';
const PORT = process.env.PORT || 8010, SEED = +(process.argv[2] || 1234);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1200000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 960, height: 432 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };

await page.goto(`http://127.0.0.1:${PORT}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'mateo'); });
await page.evaluate(() => document.getElementById('btnNewGame').click());
await new Promise((r) => setTimeout(r, 400));
await page.evaluate((seed) => { window.__maze.ui.seedMode = 'manual'; document.getElementById('inpSeed').value = String(seed); document.getElementById('btnStart').click(); }, SEED);
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 90000 });

const HELP = () => {
  const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player;
  window.__T = {
    step(n = 1, dt = 1 / 30, each) { for (let i = 0; i < n; i++) { g.input.keys.clear(); g.input.moveX = 0; g.input.moveY = 0; g.state = 'play'; if (window.__T.god) p.health = p.maxHealth; g.update(dt); each?.(i); } },
    go(x, y) { p.floor = 0; p.x = x; p.y = y; p.z = 0; p.vz = 0; p.vx = p.vy = 0; p.resting = null; },
    spot(x, y, zone) { return L.safeSpot(x, y, zone); },
    anchor(id) { return L.anchors.find((a) => a.id === id); },
    D: () => g.s03.director,
    U: (id) => g.s03.director.unit(id),
    // reloj real: de noche, al principio de la noche; de día, a media mañana (el juego recalcula isNight cada paso)
    night(on) { if (!!on !== !!g.isNight) { g.cycleT = on ? g.dayLen + 5 : 60; g.updateCycle(0.01); } },
  };
};
await page.evaluate(HELP);
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 5000; window.requestAnimationFrame = () => 0; });

// ------------------------------------------------------------ 1 · elenco y reparto
const r1 = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, L = w.g2s03, T = window.__T, D = T.D(), out = {};
  const a = T.anchor('avenida.torno'), s = T.spot(a.x + 2, a.y + 4, 'avenida'); T.go(s.x, s.y); T.step(4);
  out.n = D.units.size;
  const types = new Set(), bad = [];
  for (const o of D.units.values()) {
    types.add(o.g2boss || o.spec || o.form);
    const R = D._R(o), z = L.zoneAt(Math.floor(o.home.x), Math.floor(o.home.y));
    if (z !== R.zone || z === 'refugio' || w.circleBlocked(0, o.home.x, o.home.y, 0.6)) bad.push(R.id + ':' + z);
  }
  out.types = [...types]; out.bad = bad;
  const plan2 = D._plan(); out.same = [...D.units.values()].every((o) => { const q = plan2.get(o.g2r); return q && Math.abs(q.x - o.home.x) + Math.abs(q.y - o.home.y) < 1e-6; });
  out.inR1Rng = g.grievers.filter((o) => !o.sid).length;
  return out;
});
console.log(JSON.stringify(r1));
ok(r1.n === 16 && r1.types.length >= 10, `${r1.n} criaturas de ${r1.types.length} tipos: ${r1.types.join(', ')}`);
ok(!r1.bad.length, `cada una en su ambiente, fuera del refugio y de la piedra ${r1.bad.join(' ')}`);
ok(r1.same, 'mismo sitio con la misma semilla (azar propio)');

// ------------------------------------------------------------ 2 · nada aparece a la vista; nunca dos élites; tope de hostiles
const r2 = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, T = window.__T, D = T.D(), out = { seenUnpark: 0, unparks: 0, elites2: 0, maxHostile: 0 };
  const orig = D._unpark.bind(D);
  D._unpark = (o, R, at) => { out.unparks++; if (D._visible(at.x, at.y)) out.seenUnpark++; return orig(o, R, at); };
  const tour = ['avenida.torno', 'galerias.patio', 'galerias.contrapeso', 'cruce.farol', 'cruce.oyente', 'jardin.vado', 'plaza.brasero.1', 'avenida.suministros'];
  const watch = () => { let e = 0, h = 0; for (const o of D.units.values()) { if (o.parked || o.dead) continue; if (o.elite) e++; if (!o.g2boss && !(o.spec && ['ciervo', 'castor', 'ciguena', 'libelula'].includes(o.spec))) h++; } if (e > 1) out.elites2++; out.maxHostile = Math.max(out.maxHostile, h); };
  for (const night of [false, true]) {
    T.night(night);
    for (const id of tour) { const a = T.anchor(id), s = T.spot(a.x, a.y); T.go(s.x, s.y); T.step(150, 1 / 30, watch); }
  }
  D._unpark = orig;
  // la ronda nocturna del minotauro cambia cada noche
  const r1 = D.routeFor(1).map((q) => `${q.x | 0},${q.y | 0}`).join(' '), r2 = D.routeFor(2).map((q) => `${q.x | 0},${q.y | 0}`).join(' ');
  out.routeN = D.routeFor(1).length; out.routeDiff = r1 !== r2;
  return out;
});
console.log(JSON.stringify(r2));
ok(r2.unparks > 6 && r2.seenUnpark === 0, `${r2.unparks} apariciones en un recorrido de día y de noche, ninguna a la vista`);
ok(r2.elites2 === 0, 'nunca dos élites activas a la vez');
ok(r2.maxHostile <= 6, `como mucho ${r2.maxHostile} hostiles despiertos a la vez`);
ok(r2.routeN >= 4 && r2.routeDiff, `la ronda del minotauro tiene ${r2.routeN} puntos y cambia de una noche a otra`);

// ------------------------------------------------------------ 3 · minotauro contra la columna, licántropo por el flanco, refugio
const r3 = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, T = window.__T, D = T.D(), out = {};
  T.night(true);
  for (const o of D.units.values()) if (!o.parked && !o.g2boss) D._park(o);
  const m = T.U('minotauro');
  // un punto del cruce con piedra a 3–6 u en alguna dirección
  let at = null, dir = null;
  for (const i of L.valid) { const x = (i % w.W) + 0.5, y = ((i / w.W) | 0) + 0.5; if (L.zoneAt(x | 0, y | 0) !== 'cruce' || w.circleBlocked(0, x, y, 1.4)) continue;
    for (let k = 0; k < 8 && !dir; k++) { const a = k * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); let hit = 0; for (let r = 1.5; r < 7; r += 0.3) if (w.circleBlocked(0, x + c * r, y + s * r, 0.5)) { hit = r; break; } if (hit > 3 && hit < 6.5) dir = { c, s }; }
    if (dir) { at = { x, y }; break; } }
  D._unpark(m, D._R(m), at); m.x = at.x; m.y = at.y;
  // el corredor justo detrás de la piedra (al otro lado)
  T.go(at.x + dir.c * 9, at.y + dir.s * 9);
  m.state = 1; m.attackCd = 0; m.startAttack('charge', g, null); m.atk.dx = dir.c; m.atk.dy = dir.s; m._charging = true;
  let stun = 0; T.step(60, 1 / 30, () => { stun = Math.max(stun, m.stun || 0); });
  out.stun = +stun.toFixed(2); out.tired = m.tired || 0;
  D._park(m);
  // licántropo: entra por el costado, fuera de la vista
  const l = T.U('licantropo'), a = T.anchor('cruce.farol'), s = T.spot(a.x, a.y, 'cruce'); T.go(s.x, s.y); p.dir = p.body = 0;
  const f = D._flankSpot(l); out.flank = !!f && !D._visible(f.x, f.y);
  if (f) { const d = Math.hypot(f.x - p.x, f.y - p.y); out.flankD = +d.toFixed(1); out.side = +(1 - Math.abs((f.x - p.x) / d)).toFixed(2); }
  // refugio descubierto: la IA del juego lo cuenta como refugio
  const hog = T.anchor('refugio.hoguera'); g.s03.found.grieta = 1;
  out.refuge = !!g.wx?.refugeAt?.(0, hog.x, hog.y, 1.5) && !g.wx?.refugeAt?.(0, s.x, s.y, 1.5);
  g.s03.found.grieta = 0;
  return out;
});
console.log(JSON.stringify(r3));
ok(r3.stun >= 3 && r3.tired === 1, `el minotauro que embiste la piedra se queda agotado ${r3.stun} s`);
ok(r3.flank && r3.side > 0.5, `el licántropo entra por un flanco a ${r3.flankD} u, fuera de la vista (costado ${r3.side})`);
ok(r3.refuge, 'el refugio descubierto cuenta como refugio para la IA (allí no persiguen); el cruce no');

// ------------------------------------------------------------ 4 · Rastro de confianza
const r4 = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, T = window.__T, D = T.D(), out = {};
  T.night(false);
  const deer = T.U('ciervo'), leo = T.U('leopardo'), v = T.anchor('jardin.vado');
  for (const o of [deer, leo]) if (o.parked) D._unpark(o, D._R(o), o.home);
  D.rescue = null; D.rescued = false;
  const s = T.spot(v.x, v.y, 'jardin'); T.go(s.x, s.y); T.step(4);
  out.stalk = D.rescue?.st; out.wounded = deer.hp < deer.maxHp;
  g.combat.damageGriever(leo, 1e6, 0.5, 1, { fromX: leo.x + 1, fromY: leo.y }); T.step(2);
  out.leoDead = leo.dead; out.trail = D.rescue?.st;
  // seguirlo a unos 9 u, como haría el jugador
  let n = 0; for (; n < 1800 && D.rescue?.st === 'trail'; n++) { const dx = deer.x - p.x, dy = deer.y - p.y, d = Math.hypot(dx, dy) || 1; if (d > 11 || !w.hasLineOfSight(0, p.x, p.y, deer.x, deer.y, d + 1)) { const q = L.safeSpot(deer.x - dx / d * 8, deer.y - dy / d * 8, null); if (q) T.go(q.x, q.y); } T.step(1); }
  out.done = D.rescue?.st; out.rastro = !!g.s03.found.rastro; out.secs = +(n / 30).toFixed(1);
  const gr = L.secrets.find((q) => q.id === 'grieta'); out.nearCrack = +Math.hypot(deer.x - (gr.x0 + gr.x1) / 2, deer.y - (gr.y0 + gr.y1) / 2).toFixed(1);
  return out;
});
console.log(JSON.stringify(r4));
ok(r4.stalk === 'stalk' && r4.wounded, 'de día, al llegar al vado: ciervo herido y leopardo al acecho');
ok(r4.leoDead && r4.done === 'done' && r4.rastro, `abatido el leopardo, el ciervo lleva hasta la grieta del refugio (Rastro de confianza, ${r4.secs} s, a ${r4.nearCrack} u)`);

// ------------------------------------------------------------ 5 · el Guardián
const r5 = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, T = window.__T, D = T.D(), out = {};
  for (const o of D.units.values()) if (!o.parked && !o.g2boss) D._park(o);
  const gr = T.U('guardian'), B = gr._brain, c = T.anchor('plaza.centro'); T.god = true;   // la vida se recalcula con el equipo: se cura entre fotogramas
  out.visibleAsleep = !gr.dormant && B.st === 'sleep';
  // el combate del juego lo encuentra: fijar objetivo y apuntar el golpe cuerpo a cuerpo
  { const q = L.safeSpot(gr.x + 3, gr.y, 'plaza'); T.go(q.x, q.y); const ad = Math.atan2(gr.y - p.y, gr.x - p.x); const t = g.combat.aimMelee(ad); out.meleeAim = t?.gr === gr; out.targetable = !gr.parked && gr.active !== false; }
  const evs = []; const em = g.renderer.g2.emit.bind(g.renderer.g2); g.renderer.g2.emit = (e) => { evs.push(e); return em(e); };
  // entrar en la plaza lo despierta
  const s = T.spot(gr.x + 9, gr.y, 'plaza'); T.go(s.x, s.y); T.step(3);
  out.fight = D.fight; out.st = B.st;
  T.step(70); out.fighting = B.st;
  const winds = {}, hits = {};
  // una dirección con suelo libre delante, detrás y a los lados (para poner al corredor donde haga falta)
  const at = (a, d, side) => ({ x: gr.x + Math.cos(a) * d - Math.sin(a) * side, y: gr.y + Math.sin(a) * d + Math.cos(a) * side });
  let A = 0; for (let k = 0; k < 64; k++) { const a = k * Math.PI / 32; if ([[3, 0], [6, 0], [-3.5, 0], [5, 4], [2, 0]].every(([d, s]) => { const q = at(a, d, s); return !w.circleBlocked(0, q.x, q.y, 0.5); })) { A = a; break; } }
  // el corredor delante mientras carga; cuando el Guardián se compromete (60 % del aviso), se queda o se aparta
  // sólo cuentan los golpes del propio Guardián (no los de otra criatura que pase)
  let byG = 0; const dp0 = g.damagePlayer.bind(g); g.damagePlayer = (...a) => { if (a[4] === gr) byG++; return dp0(...a); };
  const force = (kind, d, side = 0) => { B.atk = null; gr.atk = null; B.st = 'fight'; B.open = 0; B.queue = 0; const f = at(A, 2, 0); T.go(f.x, f.y); B.face = A; B._start(kind, B._target()); const h0 = byG;
    let n = 0, moved = false; while (n < 200 && B.atk) { if (!moved && B.atk.phase === 'wind' && B.atk.t >= B.atk.wind * 0.65) { const q = at(B.face, d, side); T.go(q.x, q.y); moved = true; } T.step(1); n++; } hits[kind] = byG > h0; return n; };
  // abanico: dentro golpea, a la espalda no
  force('fan', 3); out.fanIn = hits.fan;
  force('fan', -3.5); out.fanBack = hits.fan;
  force('line', 6); out.lineIn = hits.line;
  force('line', 5, 4); out.lineSide = hits.line;
  // tirón: te arrastra hasta delante de él
  const before = { x: p.x, y: p.y }; B.atk = null; B.st = 'fight'; const q = L.safeSpot(gr.x + 8, gr.y, 'plaza'); T.go(q.x, q.y); B.face = Math.atan2(p.y - gr.y, p.x - gr.x); B._start('pull', B._target());
  const d0 = Math.hypot(p.x - gr.x, p.y - gr.y); let n = 0; const jumps = []; while (n < 120 && B.atk?.kind !== 'jab') { const x0 = p.x, y0 = p.y, h0 = p.health; T.step(1); n++; if (Math.hypot(p.x - x0, p.y - y0) > 3) jumps.push({ n, from: [x0 | 0, y0 | 0], to: [p.x | 0, p.y | 0], h0, h: p.health, st: B.st, atk: B.atk?.kind, ph: B.atk?.phase, state: g.state }); } out.jumps = jumps.slice(0, 3); out.pullN = n; out.pullFrom = +d0.toFixed(1); out.pullTo = +Math.hypot(p.x - gr.x, p.y - gr.y).toFixed(1); out.jab = B.atk?.kind === 'jab'; T.step(60); void before;
  // la línea contra una columna: trabado (apertura)
  B.atk = null; B.st = 'fight'; let col = null;
  for (let k = 0; k < 64 && !col; k++) { const a = k * Math.PI / 32; for (let r = 2; r < 8.5; r += 0.3) if (w.circleBlocked(0, gr.x + Math.cos(a) * r, gr.y + Math.sin(a) * r, 0.3)) { if (r > 2.5) col = a; break; } }
  if (col == null) { // si no hay piedra a mano, se le acerca a una
    const v = L.valid.find((i) => { const x = (i % w.W) + 0.5, y = ((i / w.W) | 0) + 0.5; if (L.zoneAt(x | 0, y | 0) !== 'plaza' || w.circleBlocked(0, x, y, 1.6)) return false; for (let r = 3; r < 6; r += 0.3) if (w.circleBlocked(0, x + r, y, 0.3)) return true; return false; });
    gr.x = (v % w.W) + 0.5; gr.y = ((v / w.W) | 0) + 0.5; col = 0;
  }
  const q2 = L.safeSpot(gr.x - Math.cos(col) * 4, gr.y - Math.sin(col) * 4, null); T.go(q2.x, q2.y);
  B._start('line', B._target()); B.atk.tg = null; B.face = col; n = 0; while (n < 90 && B.st !== 'stuck') { T.step(1); B.face = col; n++; }
  out.stuck = B.st === 'stuck'; out.open = +B.open.toFixed(2);
  // golpear trabado hace más daño que de frente sin abrir
  const h1 = gr.hp; g.combat.damageGriever(gr, 50, 0.3, 1, { fromX: gr.x + Math.cos(B.face) * 2, fromY: gr.y + Math.sin(B.face) * 2, noBack: true }); const dOpen = h1 - gr.hp;
  T.step(Math.ceil((B.open + 0.2) * 30));
  const h2 = gr.hp; B.open = 0; g.combat.damageGriever(gr, 50, 0.3, 1, { fromX: gr.x + Math.cos(B.face) * 2, fromY: gr.y + Math.sin(B.face) * 2, noBack: true }); const dFront = h2 - gr.hp;
  out.dOpen = +dOpen.toFixed(1); out.dFront = +dFront.toFixed(1);
  // fase 2 (< 45 %): dos golpes con una pausa en medio
  gr.hp = gr.maxHp * 0.46; g.combat.damageGriever(gr, gr.maxHp * 0.05, 0.3, 1, { fromX: gr.x - 2, fromY: gr.y, noBack: true }); out.phase = B.phase;
  gr.x = gr.home.x; gr.y = gr.home.y; const q3 = at(A, 3, 0); T.go(q3.x, q3.y); B.atk = null; B.st = 'fight'; B.cd = 0; B.face = Math.atan2(p.y - gr.y, p.x - gr.x);
  const seq = []; n = 0; while (n < 400 && seq.filter((x) => x === 'strike').length < 2) { const a = B.atk; T.step(1); n++; const tag = B.st === 'pause' ? 'pause' : B.atk?.phase === 'strike' ? 'strike' : B.atk ? 'wind' : B.st; if (seq[seq.length - 1] !== tag) seq.push(tag); void a; }
  out.combo = seq.join('>');
  out.pauseSeen = seq.includes('pause');
  // avisos con su forma y entre 0,85 y 1,3 s
  const W = evs.filter((e) => e.type === 'windup' && e.actorId === gr.id);
  out.windN = W.length; out.windMin = Math.min(...W.map((e) => e.duration)); out.windMax = Math.max(...W.map((e) => e.duration));
  out.shapes = [...new Set(W.map((e) => e.shape))].sort().join(',');
  out.strikes = evs.filter((e) => e.type === 'strike' && e.actorId === gr.id).length;
  out.hud = !!D.bossHud();
  // huir: fuera de la plaza un rato → vuelve a su sitio entero
  const av = T.anchor('avenida.torno'), s2 = T.spot(av.x, av.y, 'avenida'); T.go(s2.x, s2.y); T.step(30 * 8);
  out.leashed = !D.fight && B.st === 'sleep' && gr.hp === gr.maxHp && Math.hypot(gr.x - gr.home.x, gr.y - gr.home.y) < 0.5;
  // muerte del jugador en pleno combate: se recompone
  T.go(s.x, s.y); T.step(4); const fight2 = D.fight; g.die(); p.health = p.maxHealth; T.go(s2.x, s2.y); T.step(2);
  out.deathReset = fight2 && !D.fight && B.st === 'sleep' && gr.hp === gr.maxHp;
  out.dbg = { fight2, fight: D.fight, st: B.st, hp: gr.hp, max: gr.maxHp, state: g.state };
  g.renderer.g2.emit = em; g.damagePlayer = dp0;
  return out;
});
console.log(JSON.stringify(r5));
ok(r5.visibleAsleep, 'el Guardián se ve de pie en la plaza antes de despertar (no aparece de golpe)');
ok(r5.meleeAim && r5.targetable, 'el combate del juego lo apunta y lo golpea (no está aparcado)');
ok(r5.fight && r5.st === 'wake' && r5.fighting === 'fight', 'entrar en la plaza lo despierta');
ok(r5.fanIn && !r5.fanBack, 'abanico: golpea delante, no a su espalda');
ok(r5.lineIn && !r5.lineSide, 'línea: golpea en la franja, no al lado');
ok(r5.jab && r5.pullTo < r5.pullFrom - 3, `tirón de cadena: te arrastra de ${r5.pullFrom} a ${r5.pullTo} u y encadena un golpe corto`);
ok(r5.stuck && r5.open > 2, `la línea que muerde la piedra lo deja trabado ${r5.open} s`);
ok(r5.dOpen > r5.dFront * 1.5, `trabado recibe más (${r5.dOpen} contra ${r5.dFront} de frente)`);
ok(r5.phase === 2 && r5.pauseSeen && /strike.*pause.*wind.*strike/.test(r5.combo), `bajo el 45 %: dos golpes con pausa (${r5.combo})`);
ok(r5.windN >= 6 && r5.windMin >= 0.85 && r5.windMax <= 1.3 && r5.shapes.includes('fan') && r5.shapes.includes('line') && r5.shapes.includes('chain'), `${r5.windN} avisos de ${r5.windMin.toFixed(2)}–${r5.windMax.toFixed(2)} s con forma ${r5.shapes}; ${r5.strikes} golpes`);
ok(r5.hud, 'barra del Guardián durante el combate');
ok(r5.leashed, 'huir de la plaza: vuelve a su sitio entero');
ok(r5.deathReset, 'si caes en el combate, el Guardián se recompone');

// ------------------------------------------------------------ 6 · victoria y recompensa única
const r6 = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, T = window.__T, D = T.D(), out = {};
  const gr = T.U('guardian'), B = gr._brain, inv = window.__maze.inv;
  const bag0 = JSON.stringify(g.player.gear?.bag?.map((i) => i.def) || []);
  out.custodio0 = JSON.stringify(g.legacy?.won || {});
  out.verdugo0 = JSON.stringify(g.wx?.state?.kills?.[Object.keys(g.wx?.state?.kills || {}).find((k) => /verdugo/.test(k))] ?? null);
  const s = T.spot(gr.x + 6, gr.y, 'plaza'); T.go(s.x, s.y); T.step(80);
  out.retorno0 = w.isBlocked(0, ...(() => { const q = L.gates.find((t) => t.id === 'plaza.este'), i = q.cells[(q.cells.length / 2) | 0]; return [i % w.W, (i / w.W) | 0]; })());
  for (let k = 0; k < 40 && !gr.dead; k++) { B.open = 1; g.combat.damageGriever(gr, gr.maxHp, 0.3, 1, { fromX: gr.x - 2, fromY: gr.y, noBack: true }); T.step(1); }
  T.step(10);
  out.dead = gr.dead; out.boss = g.s03.found.boss;
  out.retorno1 = w.isBlocked(0, ...(() => { const q = L.gates.find((t) => t.id === 'plaza.este'), i = q.cells[(q.cells.length / 2) | 0]; return [i % w.W, (i / w.W) | 0]; })());
  const G = g.player.gear;
  out.bagHas = G.bag.filter((i) => i.def === 'guantes_cadena').length;
  out.rar = G.bag.find((i) => i.def === 'guantes_cadena')?.rar;
  out.custodio1 = JSON.stringify(g.legacy?.won || {});
  out.hint = (() => { const a = T.anchor('avenida.torno'); const q = T.spot(a.x, a.y, 'avenida'); T.go(q.x, q.y); T.step(2); return g.s03.hint(); })();
  // otra vez: no se repite
  D.grantReward(gr.x, gr.y); D._victory(gr);
  out.bagHas2 = G.bag.filter((i) => i.def === 'guantes_cadena').length;
  out.noRandom = !(window.__maze.lootPool?.()?.includes?.('guantes_cadena'));
  out.bag0 = bag0; void inv;
  g.state = 'play'; g.saveNow();
  return out;
});
console.log(JSON.stringify(r6));
ok(r6.dead && r6.boss === 1 && r6.retorno0 && !r6.retorno1, 'vencer al Guardián abre la Reja del Retorno');
ok(r6.bagHas === 1 && /legendario|epico/.test(r6.rar), `los Guanteletes de la Cadena van a la mochila (${r6.rar})`);
ok(r6.bagHas2 === 1, 'la recompensa no se repite');
ok(r6.custodio0 === r6.custodio1, 'el Custodio y su Arcón no se tocan');
ok(/reparado|torno/.test(r6.hint), `el torno cambia («${r6.hint}»)`);

// ------------------------------------------------------------ 7 · continuar
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate(() => document.getElementById('btnContinue')?.click());
await page.waitForFunction(() => window.__maze.game.state === 'play' || window.__maze.game.state === 'intro', { timeout: 90000 });
await page.evaluate(HELP);
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro?.(true); window.requestAnimationFrame = () => 0; });
const r7 = await page.evaluate(() => {
  const g = window.__maze.game, T = window.__T, D = T.D(), out = {};
  T.step(30);
  out.n = D.units.size; out.all = g.grievers.filter((o) => o.g2 === 's03').length;
  const gr = T.U('guardian'); out.dead = gr?.dead; out.brain = gr?._brain?.st;
  out.bag = g.player.gear.bag.filter((i) => i.def === 'guantes_cadena').length;
  out.rewarded = D.rewarded; out.rastro = !!g.s03.found.rastro;
  const c = T.anchor('plaza.centro'), s = T.spot(c.x + 6, c.y, 'plaza'); T.go(s.x, s.y); T.step(60); out.fight = D.fight;
  return out;
});
console.log(JSON.stringify(r7));
ok(r7.n === 16 && r7.all === 16, `al continuar: las 16 criaturas, sin duplicar (${r7.all})`);
ok(r7.dead && r7.brain === 'dead' && !r7.fight, 'el Guardián sigue vencido y no vuelve a pelear');
ok(r7.bag === 1 && r7.rewarded && r7.rastro, 'la pieza sigue en la mochila una sola vez; el rastro sigue descubierto');

const e = [...new Set(errors)].filter((x) => !/KHR|WebGL/.test(x));
ok(!e.length, `sin errores de página (${e.length}) ${e.slice(0, 3).join(' | ')}`);
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nOK todas');
process.exit(fails ? 1 : 0);
