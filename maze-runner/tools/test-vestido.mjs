/* EXP-01B §5 — el vestido de la Región 3 (src/vestido.js, src/vestido3d.js).
   Node (10 semillas): cada escena de las Galerías en cada partida (caídos
   en poses distintas, mochilas, mapas, mensajes, puerta tapiada, cuerdas,
   marcas), el Paso del Verdugo (duelos fuera de la ronda, arrastre sobre
   ella, flechas hacia las bocas), las trampas del Paso de los Que Huyeron
   en su túnel, las anclas del Distrito dentro de sus edificios, sitios
   válidos (suelo, su sector, sin agua, alcanzables), sin repetir texto en
   la misma escena seguido, determinismo y la R1/R2 intactas.
   Navegador (juego completo): examinar un caído (el aviso marca la trampa),
   registrar una mochila (materiales), copiar un mapa (el sector aparece en
   el tuyo, con huecos), leer un mensaje y la puerta tapiada, las saeteras
   y las losas del paso disparan de verdad, guardar → cargar, todo se
   dibuja y capturas en docs/exp01b/vestido-*.jpg.
   Uso: node tools/test-vestido.mjs   (BASE=http://127.0.0.1:8060/) */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { World, T } from '../src/world.js';
import { ESCENAS } from '../src/data/vestido.js';

let okN = 0, bad = 0;
const ok = (c, msg, d) => { console.log(`  ${c ? '✓' : '✗'} ${msg} ${d !== undefined ? (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); c ? okN++ : bad++; };
const R3 = /^r03\./;

const SEEDS = [42, 1, 7, 12345, 31337, 20261105, 99, 2024, 1234, 20261221];
const rows = [];
for (const seed of SEEDS) {
  const w = new World(seed), V = w.vestido, W = w.W, H = w.H;
  const r = { seed, n: V.pois.length, bad: [], st: V.stats };
  const secs = w.sectors.filter((s) => R3.test(s.id)), regs = new Set(secs.map((s) => s.n));
  // alcanzable por el suelo desde la entrada de la R3 (las puertas cuentan como paso)
  const P = new Uint8Array(W * H); const g0 = w.grid[0], rg = w.region[0];
  for (let i = 0; i < W * H; i++) if (regs.has(rg[i]) && g0[i] !== T.WALL && g0[i] !== T.PROP && g0[i] !== T.VOID) P[i] = 1;
  const D = new Int32Array(W * H).fill(-1), q = [];
  const seedsXY = secs.filter((s) => (s.floor || 0) === 0).map((s) => s.center).filter(Boolean);
  for (const c of seedsXY) for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) { const i = (Math.floor(c.y) + dy) * W + Math.floor(c.x) + dx; if (P[i] && D[i] < 0) { D[i] = 0; q.push(i); } }
  for (let h = 0; h < q.length; h++) { const i = q[h]; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && P[j] && D[j] < 0) { D[j] = D[i] + 1; q.push(j); } }
  for (const p of V.pois) {
    const i = Math.floor(p.y) * W + Math.floor(p.x), t = w.grid[p.floor][i];
    if (t !== T.FLOOR) r.bad.push(`${p.id} ${p.kind}: en ${t}`);
    else if (w.bio?.terrain?.[p.floor]?.[i] === 1) r.bad.push(`${p.id}: en el agua`);
    else if (w.sectorByN.get(rg[i])?.id !== p.sid) r.bad.push(`${p.id}: fuera de su sector`);
    else if (D[i] < 0 && !(p.kind === 'decor' && p.flat)) r.bad.push(`${p.id} ${p.kind}: aislado`);
    if ((p.kind === 'mensaje' || p.kind === 'tapiada' || (p.kind === 'decor' && (p.dk === 'marcas' || p.dk === 'cuerda_muro'))) && !p.face) r.bad.push(`${p.id}: pieza de muro sin muro`);
    if (p.face && w.typeAt(p.floor, Math.floor(p.x + p.face[0] * 0.6), Math.floor(p.y + p.face[1] * 0.6)) !== T.WALL) r.bad.push(`${p.id}: el muro no está detrás`);
  }
  const by = V.stats.by;
  r.galScenes = ['sorpresa', 'refugio', 'huida', 'guardia', 'cartografo', 'atrapado', 'acurrucado'].filter((e) => by[`caido.${e}`] > 0);
  r.poses = new Set(V.pois.filter((p) => p.kind === 'caido').map((p) => p.pose)).size;
  r.caidos = V.pois.filter((p) => p.kind === 'caido').length;
  r.mochilas = by.mochila || 0; r.mapas = V.pois.filter((p) => p.kind === 'mapa'); r.msgs = by.mensaje || 0;
  r.wallStuff = (by['decor.marcas'] || 0) + (by['decor.cuerda_muro'] || 0);
  r.camp = ['hoguera', 'lona', 'sacos', 'cajas', 'barriles', 'herramientas', 'cuerda'].filter((k) => by[`decor.${k}`] > 0).length;
  // textos: en una misma escena, dos seguidos nunca son iguales (si hay variantes)
  const byEsc = {}; for (const p of V.pois.filter((o) => o.kind === 'caido')) (byEsc[p.esc] ||= []).push(p.text);
  r.repeat = Object.entries(byEsc).filter(([e, a]) => ESCENAS[e].text.length > 1 && a.some((t, k) => k && t === a[k - 1])).map(([e]) => e);
  // composición: dos caídos de la misma escena no comparten pose+giro+variación
  r.sameComp = V.pois.filter((p) => p.kind === 'caido').map((p) => `${p.pose}:${p.rot.toFixed(2)}:${p.v}`).length - new Set(V.pois.filter((p) => p.kind === 'caido').map((p) => `${p.pose}:${p.rot.toFixed(2)}:${p.v}`)).size;
  // Verdugo
  const vs = secs.find((s) => s.arch === 'verdugo');
  const near = (p, d) => (vs.patrol || []).some(([x, y]) => Math.hypot(x - p.x, y - p.y) < d);
  r.duelos = V.pois.filter((p) => p.esc === 'duelo');
  r.dueloOnPatrol = r.duelos.filter((p) => near(p, 4)).length;
  r.drag = V.pois.filter((p) => p.dk === 'arrastre'); r.dragOn = r.drag.filter((p) => near(p, 0.5)).length;
  r.arrows = V.pois.filter((p) => p.dk === 'flecha');
  r.arrowsOk = r.arrows.filter((p) => { const l = w.links.find((o) => o.id === p.to); if (!l) return false; const gx = l.cells[0][0] * 6 + 3, gy = l.cells[0][1] * 6 + 3; const f = [Math.sin(p.rot), Math.cos(p.rot)]; const d = [gx - p.x, gy - p.y], n = Math.hypot(...d); return (f[0] * d[0] + f[1] * d[1]) / n > 0.99; }).length;
  r.mouths = new Set(r.arrows.map((p) => p.to)).size;
  // trampas del paso A–B
  const gate = w.gates.find((g) => g.link === 'r03.s01-s02');
  r.traps = V.hazards.map((h) => h.kind);
  r.trapsIn = V.hazards.filter((h) => Math.hypot(h.x - (gate.x + 3), h.y - (gate.y + 3)) < 20 && w.grid[0][Math.floor(h.y) * W + Math.floor(h.x)] === T.FLOOR).length;
  r.warned = V.pois.some((p) => p.kind === 'caido' && p.about && V.hazards.some((h) => h.id === p.about));
  r.trapIds = new Set(w.ex.hazards.map((h) => h.id)).size === w.ex.hazards.length;
  // Distrito
  const ds = secs.find((s) => s.arch === 'distrito');
  r.hab = V.habitantes;
  r.habIn = V.habitantes.filter((h) => { const b = h.building; const lx = Math.floor(h.x / 6), ly = Math.floor(h.y / 6); return lx > b.x && lx < b.x + b.w - 1 && ly > b.y && ly < b.y + b.h - 1 && w.grid[0][Math.floor(h.y) * W + Math.floor(h.x)] === T.FLOOR; }).length;
  void ds;
  // ids únicos
  r.idsUnique = new Set(w.ex.pois.map((p) => p.id)).size === w.ex.pois.length;
  // determinismo
  const w2 = new World(seed);
  r.same = JSON.stringify(w2.vestido.pois.map((p) => [p.id, p.kind, p.x, p.y, p.text])) === JSON.stringify(V.pois.map((p) => [p.id, p.kind, p.x, p.y, p.text]));
  // R1 y R2 (y lo de antes en la R3): mismo mundo sin la capa
  World.noVestido = true; const w0 = new World(seed); World.noVestido = false;
  let gridSame = true; for (const f of [0, 1]) for (let i = 0; i < W * H; i++) if (w0.grid[f][i] !== w.grid[f][i]) { gridSame = false; break; }
  const key = (a) => JSON.stringify(a.map((p) => [p.id, p.kind, p.x, p.y]));
  r.before = gridSame && key(w0.ex.pois) === key(w.ex.pois.filter((p) => !V.pois.includes(p))) && key(w0.ex.hazards) === key(w.ex.hazards.filter((h) => !V.hazards.includes(h)))
    && key(w0.pois) === key(w.pois) && key(w0.refugios.list) === key(w.refugios.list) && w0.gates.length === w.gates.length;
  rows.push(r);
}
console.log(`Node · ${SEEDS.length} semillas`);
console.table(rows.map((r) => ({ seed: r.seed, piezas: r.n, caidos: r.caidos, poses: r.poses, mochilas: r.mochilas, mapas: r.mapas.length, mensajes: r.msgs, muro: r.wallStuff, campamento: r.camp, duelos: r.duelos.length, flechas: `${r.arrowsOk}/${r.arrows.length}`, trampas: r.traps.join('+'), anclas: r.hab.length })));
ok(rows.every((r) => !r.bad.length), 'todas las piezas sobre suelo, en su sector, fuera del agua, alcanzables y las de muro contra un muro', rows.flatMap((r) => r.bad).slice(0, 6));
ok(rows.every((r) => r.galScenes.length === 7), 'Galerías: las siete escenas en cada partida (sorpresa, refugio, huida, guardia, cartógrafo, atrapado, acurrucado)', rows.map((r) => r.galScenes.length).join(','));
ok(rows.every((r) => r.poses === 8), 'ocho poses distintas de esqueleto en cada partida', rows.map((r) => r.poses).join(','));
ok(rows.every((r) => !r.repeat.length && r.sameComp === 0), 'ninguna composición repetida y ningún texto igual seguido en la misma escena', rows.flatMap((r) => r.repeat));
ok(rows.every((r) => r.mochilas >= 4 && r.mapas.length >= 1 && r.mapas.every((m) => m.target && m.target !== m.sid) && r.msgs >= 3), 'mochilas (≥4), mapas incompletos de otro sector (≥1) y mensajes (≥3)', rows.map((r) => `${r.mochilas}/${r.mapas.length}/${r.msgs}`).join(' '));
ok(rows.every((r) => r.camp >= 6 && r.wallStuff >= 8 && r.st.by.tapiada >= 1), 'campamento completo, puerta tapiada, cuerdas y marcas en los muros', rows.map((r) => `${r.camp}/${r.wallStuff}`).join(' '));
ok(rows.every((r) => r.duelos.length >= 4 && r.dueloOnPatrol === 0), 'Verdugo: duelos (partidos en dos) fuera de la ronda', rows.map((r) => `${r.duelos.length}:${r.dueloOnPatrol}`).join(' '));
ok(rows.every((r) => r.drag.length >= 3 && r.dragOn === r.drag.length), 'Verdugo: marcas de arrastre sobre la ronda', rows.map((r) => `${r.dragOn}/${r.drag.length}`).join(' '));
ok(rows.every((r) => r.arrows.length >= 4 && r.arrowsOk === r.arrows.length && r.mouths >= 3), 'Verdugo: flechas de tiza hacia las bocas (rutas de retirada)', rows.map((r) => `${r.arrowsOk}/${r.arrows.length}·${r.mouths}`).join(' '));
ok(rows.every((r) => r.traps.includes('saeteras') && r.traps.includes('losas') && r.trapsIn === r.traps.length && r.warned && r.trapIds), 'Paso de los Que Huyeron: saeteras y losas en el túnel; un caído avisa', rows.map((r) => r.traps.join('+')).join(' '));
ok(rows.every((r) => r.hab.length >= 4 && r.habIn === r.hab.length && ['herrero', 'curandero', 'comerciante', 'explorador'].every((k) => r.hab.some((h) => h.role === k))), 'Distrito: anclas para herrero, curandero, comerciante y explorador dentro de sus edificios', rows.map((r) => `${r.habIn}/${r.hab.length}`).join(' '));
ok(rows.every((r) => r.idsUnique), 'ids únicos (puntos de interés y peligros)');
ok(rows.every((r) => r.same), 'misma semilla ⇒ mismo vestido');
ok(rows.every((r) => r.before), 'nada de lo anterior cambia (rejilla, R1, R2, refugios y demás puntos de interés)');

/* ---------------------------------------------------------- navegador */
const BASE = process.env.BASE || 'http://127.0.0.1:8060/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (rq) => (/fonts\.(googleapis|gstatic)\.com/.test(rq.url()) ? rq.abort() : rq.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 960, height: 540 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click());
await page.waitForSelector('#inpName', { timeout: 15000 }).catch(() => {});
await page.type('#inpName', 'Vestido').catch(() => {});
await page.evaluate(() => document.getElementById('btnStart')?.click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1000; });
await new Promise((r) => setTimeout(r, 800));

const B = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, p = g.player, V = w.vestido, out = {}, st = g.wx.state.ex;
  const toasts = []; const t0 = g.toast?.bind(g); g.toast = (m, d) => { toasts.push(m); return t0?.(m, d); };
  for (const gr of g.grievers) gr.parked = true;
  const at = (q, dx = 0, dy = 0) => { p.floor = q.floor; p.x = q.x + dx; p.y = q.y + dy; p.vx = p.vy = 0; p.crouch = false; p.running = p.sprinting = false; g.update(1 / 60); };
  const use = (q) => {
    const back = q.face ? [[-q.face[0] * 0.9, -q.face[1] * 0.9], [-q.face[0] * 1.3, -q.face[1] * 1.3]] : [];
    for (const [dx, dy] of [...back, [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [0, 0], [1, 1], [-1, -1]]) { if (w.circleBlocked(q.floor, q.x + dx, q.y + dy, 0.4)) continue; at(q, dx, dy); break; }
    const near = g.disc._near(2.7);
    const n0 = toasts.length; const h = g.disc.hint(); g.interact();
    return { hint: h, near: near?.id, done: !!st.done[q.id], toast: toasts.slice(n0).join(' | ') };
  };
  out.layer = !!V && V.pois.length > 0;
  // 1) el caído del paso A–B: avisa de la trampa (queda marcada como conocida)
  const warn = V.pois.find((q) => q.kind === 'caido' && q.about);
  out.warnBefore = st.haz[warn.about] != null;
  out.caido = use(warn);
  out.warnAfter = st.haz[warn.about] != null;
  out.diary = (g.progress?.diary || g.progress?.state?.diary || []).length;
  // 2) una mochila: materiales para reparar refugios
  const mo = V.pois.find((q) => q.kind === 'mochila');
  p.mats = {}; const coins0 = p.coins || 0;
  out.mochila = use(mo); out.mats = { ...p.mats }; out.coins = (p.coins || 0) - coins0;
  out.mochila2 = use(mo);
  // 3) un mapa: el sector aparece en el tuyo, con huecos
  const ma = V.pois.find((q) => q.kind === 'mapa');
  const ts = w.sectorById.get(ma.target), seen = g.minimap.seen[ts.floor || 0];
  const cnt = () => { let n = 0, tot = 0; const r = ts.rect; for (let y = r.y0; y < r.y0 + r.h; y++) for (let x = r.x0; x < r.x0 + r.w; x++) { const i = y * w.W + x; if (w.region[ts.floor || 0][i] !== ts.n || w.grid[ts.floor || 0][i] === 1) continue; tot++; if (seen[i]) n++; } return [n, tot]; };
  out.mapBefore = cnt();
  out.mapa = use(ma);
  out.mapAfter = cnt();
  // 4) mensaje y puerta tapiada
  out.mensaje = use(V.pois.find((q) => q.kind === 'mensaje'));
  out.tapiada = use(V.pois.find((q) => q.kind === 'tapiada'));
  // 5) restos de pelea (se examinan) y decorado (no)
  out.restos = use(V.pois.find((q) => q.dk === 'restos_combate'));
  const deco = V.pois.find((q) => q.dk === 'cajas' || q.dk === 'sacos');
  out.decorUsable = g.disc._usable(deco);
  // 6) las trampas del paso: saeteras (de pie) y losas (corriendo)
  const sae = V.hazards.find((h) => h.kind === 'saeteras'), los = V.hazards.find((h) => h.kind === 'losas');
  const h0 = p.health;
  at(sae, 0.3, 0);
  for (let i = 0; i < 90; i++) g.update(1 / 30);
  out.saeHit = h0 - p.health; out.saeKnown = st.haz[sae.id] != null;
  p.health = 1000;
  // agachado no salta
  const S = g.disc._hz.get(sae.id); if (S) { S.cd = 0; S.warn = -1; }
  p.floor = sae.floor; p.x = sae.x; p.y = sae.y; p.crouch = true; g.update(1 / 60); p.crouch = true;
  for (let i = 0; i < 40; i++) { p.crouch = true; g.update(1 / 30); }
  out.saeCrouch = 1000 - p.health; p.crouch = false;
  p.health = 1000;
  p.floor = los.floor; p.x = los.x + 0.2; p.y = los.y; p.running = true; p.sprinting = true; p.moving = true;
  g.disc._hazards(1 / 30);
  out.losas = !!st.done[los.id]; out.losHit = 1000 - p.health;
  p.running = p.sprinting = p.moving = false; p.health = 1000; p.stuckT = 0;
  out.toasts = toasts.slice(-4);
  out.ids = { caido: warn.id, mochila: mo.id, mapa: ma.id };
  return out;
});
ok(B.layer, 'el vestido está en la partida');
ok(/restos/.test(B.caido.hint) && B.caido.done && /✝/.test(B.caido.toast), 'se examina un caído', B.caido);
ok(!B.warnBefore && B.warnAfter, 'el caído del paso avisa: la trampa queda conocida (en el mapa)', { antes: B.warnBefore, después: B.warnAfter });
ok(/mochila/.test(B.mochila.hint) && B.mochila.done && (B.mats.madera || 0) >= 1 && (B.mats.fibra || 0) >= 1 && B.coins > 0, 'una mochila se registra: madera, fibra (y más) y monedas', { mats: B.mats, coins: B.coins });
ok(!B.mochila2.toast.includes('🎒'), 'una mochila sólo se registra una vez', B.mochila2);
const [nb, tot] = B.mapBefore, [na] = B.mapAfter;
ok(B.mapa.done && na > nb && na < tot * 0.9 && na > tot * 0.3, 'un mapa copia el otro sector en el tuyo, con huecos', { antes: nb, después: na, total: tot });
ok(B.mensaje.done && /✎/.test(B.mensaje.toast) && B.tapiada.done && /▦/.test(B.tapiada.toast), 'se leen un mensaje y la puerta tapiada', [B.mensaje.toast.slice(0, 50), B.tapiada.toast.slice(0, 50)]);
ok(B.restos.done && !B.decorUsable, 'los restos de pelea se examinan; las cajas y los sacos sólo se ven', B.restos.hint);
ok(B.saeHit > 0 && B.saeKnown && B.saeCrouch === 0, 'las saeteras del paso disparan de pie; agachado no saltan', { de_pie: B.saeHit, agachado: B.saeCrouch });
ok(B.losas && B.losHit > 0, 'las losas del paso ceden si corres', B.losHit);

// guardar → cargar
const S = await page.evaluate(async (ids) => {
  const g = window.__maze.game;
  const { snapshot, restoreRun } = await import('/src/save.js');
  const snap = JSON.parse(JSON.stringify(snapshot(g)));
  await restoreRun(g, snap);
  await new Promise((r) => setTimeout(r, 400));
  const st = g.wx.state.ex;
  return { caido: !!st.done[ids.caido], mochila: !!st.done[ids.mochila], mapa: !!st.done[ids.mapa], usable: g.disc._usable(g.world.vestido.pois.find((q) => q.id === ids.mochila)) };
}, B.ids).catch((e) => ({ err: String(e) }));
ok(S.caido && S.mochila && S.mapa && S.usable === false, 'guardar → cargar: lo examinado y lo registrado sigue así', S);

// se dibuja: caídos de cada pose, decorado y capturas
const want = [['caido', 'sentado'], ['caido', 'acurrucado'], ['caido', 'boca_abajo'], ['caido', 'de_espaldas'], ['caido', 'bajo_escombro'], ['caido', 'partido'], ['caido', 'sobre_mesa'], ['caido', 'guardia'],
  ['decor', 'hoguera'], ['decor', 'lona'], ['tapiada'], ['decor', 'restos_combate'], ['decor', 'puesto'], ['mochila']];
const shots = [];
let drawn = 0, tried = 0;
for (const [kind, sub] of want) {
  const res = await page.evaluate(async (kind, sub) => {
    const g = window.__maze.game, w = g.world, p = g.player, V = w.vestido;
    const q = V.pois.find((o) => o.kind === kind && (!sub || o.pose === sub || o.dk === sub));
    if (!q) return { none: true };
    const f = q.face ? [-q.face[0], -q.face[1]] : [Math.sin(q.rot || 0), Math.cos(q.rot || 0)];
    let best = null;
    for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 3.1]) for (let d = 3.4; d >= 1.6; d -= 0.4) {
      const c = Math.cos(a), s = Math.sin(a), dx = f[0] * c - f[1] * s, dy = f[0] * s + f[1] * c;
      const x = q.x + dx * d, y = q.y + dy * d;
      if (!w.circleBlocked(q.floor, x, y, 0.4) && w.hasLineOfSight?.(q.floor, x, y, q.x, q.y, 6) !== false) { best = [x, y]; break; }
      if (best) break;
    }
    if (!best) best = [q.x + 0.6, q.y + 0.6];
    p.floor = q.floor; p.x = best[0]; p.y = best[1]; p.vx = p.vy = 0;
    p.dir = p.body = Math.atan2(q.y - p.y, q.x - p.x);
    g.isNight = false;
    const R = g.renderer;
    for (let i = 0; i < 80; i++) { g.update(1 / 30); R.render?.(g, 1 / 30); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); }
    let found = false;
    R.scene.traverse((o) => { if (o.userData?.exP?.id === q.id) found = true; });
    g.pause?.(); const cam = R.camera; cam.position.set(p.x, 1.9, p.y); cam.lookAt(q.x, q.kind === 'tapiada' ? 1.0 : 0.3, q.y); cam.updateMatrixWorld();
    R.renderer.setPixelRatio(1); R.renderer.render(R.scene, cam);
    const url = R.renderer.domElement.toDataURL('image/jpeg', 0.85); g.resume?.();
    return { id: q.id, found, url };
  }, kind, sub);
  if (res.none) continue;
  tried++; if (res.found) drawn++;
  const name = sub || kind;
  writeFileSync(`docs/exp01b/vestido-${name}.jpg`, Buffer.from(res.url.split(',')[1], 'base64')); shots.push(name);
}
ok(tried >= 12 && drawn === tried, 'se dibujan las ocho poses, el decorado, la puerta tapiada, la mochila y el puesto', `${drawn}/${tried}`);
ok(shots.length >= 12, 'capturas (docs/exp01b/vestido-*.jpg)', shots.join(','));
ok(errors.length === 0, 'sin errores de JavaScript', errors.slice(0, 5));
console.log(`vestido: ${okN} bien, ${bad} mal`);
await browser.close();
process.exit(bad ? 1 : 0);
