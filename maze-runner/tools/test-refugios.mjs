/* EXP-01B §7–§8 — refugios y relatos de la Vigilia.
   Node (8 semillas): las siete clases en cada partida, cobertura (ningún
   punto de la R3 a más de COVER u andando de un refugio), sitios válidos
   (suelo, sin agua, sin abismo, alcanzables), documentos, el Sello más
   hondo cuanto más cerca de la bajada, carteles verdaderos por el camino
   más corto y falsos en sentido contrario, determinismo y la R1/R2
   intactas (mismo mundo con y sin la capa).
   Navegador (juego completo): examinar, reparar con materiales, escondite
   que sólo cubre agachado, leer los relatos, descanso sin fuego, guardar →
   cargar, mobiliario dibujado y capturas.
   Uso: node tools/test-refugios.mjs   (BASE=http://127.0.0.1:8060/) */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { World, T } from '../src/world.js';
import { COVER, R3ID } from '../src/refugios.js';
import { REFUGE_TYPES, DOCUMENTS } from '../src/data/refugios.js';

let okN = 0, bad = 0;
const ok = (c, msg, d) => { console.log(`  ${c ? '✓' : '✗'} ${msg} ${d !== undefined ? (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); c ? okN++ : bad++; };

const SEEDS = [42, 1, 7, 12345, 31337, 20261105, 99, 2024, 1234, 123456789];
const rows = [];
for (const seed of SEEDS) {
  const w = new World(seed), L = w.refugios, W = w.W, H = w.H;
  const R3 = w.sectors.filter((s) => R3ID.test(s.id)), regs = new Set(R3.map((s) => s.n));
  const pass = (f) => { const g = w.grid[f], r = w.region[f], P = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) if (regs.has(r[i]) && g[i] !== T.WALL && g[i] !== T.PROP && g[i] !== T.VOID) P[i] = 1; return P; };
  const P = { 0: pass(0), 1: pass(1) };
  const bfs = (f, seeds) => { const D = new Int32Array(W * H).fill(-1), q = []; for (const [x, y] of seeds) { const i = Math.floor(y) * W + Math.floor(x); if (P[f][i] && D[i] < 0) { D[i] = 0; q.push(i); } } for (let h = 0; h < q.length; h++) { const i = q[h]; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && P[f][j] && D[j] < 0 && Math.abs((j % W) - (i % W)) <= 1) { D[j] = D[i] + 1; q.push(j); } } return D; };
  const r = { seed, types: new Set(L.list.map((q) => q.rtype)).size, n: L.list.length, cover: L.stats.cover, bad: [] };
  // sitios
  const descents = w.hatches.filter((h) => /^r03-r04\./.test(h.link || ''));
  const Dd = { 0: bfs(0, descents.map((h) => [h.x, h.y])), 1: bfs(1, descents.map((h) => [h.x, h.y])) };
  for (const q of L.list) {
    const i = Math.floor(q.y) * W + Math.floor(q.x), t = w.grid[q.floor][i];
    if (t === T.WALL || t === T.VOID || t === T.PROP) r.bad.push(`${q.id}: en ${t}`);
    else if (w.bio?.terrain?.[q.floor]?.[i] === 1) r.bad.push(`${q.id}: en el agua`);
    else if (!q.hollow && Dd[q.floor][i] < 0) r.bad.push(`${q.id}: aislado`);
    if (!REFUGE_TYPES[q.rtype] || !['seguro', 'reparar', 'expuesto'].includes(q.state)) r.bad.push(`${q.id}: tipo/estado`);
    if ((q.state === 'reparar') !== (q.kind === 'shelter')) r.bad.push(`${q.id}: kind`);
  }
  // cobertura recalculada aquí (independiente de la capa)
  for (const f of [0, 1]) {
    const D = bfs(f, L.list.filter((q) => q.floor === f).map((q) => [q.x, q.y]));
    let far = 0; for (let i = 0; i < W * H; i++) if (P[f][i] && D[i] > far) far = D[i];
    r['far' + f] = far;
  }
  // documentos, sellos, carteles
  const ex = w.ex.pois;
  r.docs = ex.filter((q) => q.kind === 'documento');
  r.sellos = ex.filter((q) => q.kind === 'sello');
  r.signs = ex.filter((q) => q.kind === 'cartel');
  r.marks = ex.filter((q) => q.kind === 'rastro');
  const tierAvg = (t) => { const a = r.sellos.filter((q) => q.tier === t).map((q) => Dd[q.floor][Math.floor(q.y) * W + Math.floor(q.x)]).filter((v) => v >= 0); return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; };
  r.tiers = ['cerca', 'medio', 'lejos'].map(tierAvg);
  const safe = { 0: bfs(0, L.list.filter((q) => q.floor === 0 && q.state === 'seguro').map((q) => [q.x, q.y])), 1: bfs(1, L.list.filter((q) => q.floor === 1 && q.state === 'seguro').map((q) => [q.x, q.y])) };
  r.signBad = [];
  for (const q of r.signs) {
    const D = q.about === 'bajada' ? Dd[q.floor] : safe[q.floor];
    const a = D[Math.floor(q.y) * W + Math.floor(q.x)], b = D[Math.floor(q.y + q.dir[1] * 5) * W + Math.floor(q.x + q.dir[0] * 5)];
    if (!(a >= 0 && b >= 0) || (q.truth ? !(b < a) : !(b > a))) r.signBad.push(`${q.id} ${q.truth ? 'verdadero' : 'falso'} ${a}→${b}`);
  }
  // determinismo
  const w2 = new World(seed);
  r.same = JSON.stringify(w2.refugios.list.map((q) => [q.id, q.rtype, q.x, q.y])) === JSON.stringify(L.list.map((q) => [q.id, q.rtype, q.x, q.y]))
    && JSON.stringify(w2.ex.pois.map((q) => q.id)) === JSON.stringify(w.ex.pois.map((q) => q.id));
  // la R1 y la R2: mismo mundo sin la capa (rejilla idéntica; fuera de la R3 los mismos puntos de interés)
  World.noRefugios = true; const w0 = new World(seed); World.noRefugios = false;
  let gridSame = true; for (const f of [0, 1]) for (let i = 0; i < W * H; i++) if (w0.grid[f][i] !== w.grid[f][i]) { gridSame = false; break; }
  const outR3 = (arr) => JSON.stringify(arr.filter((q) => !R3ID.test(q.sid || '')).map((q) => [q.id, q.kind, q.x, q.y]));
  r.r12 = gridSame && outR3(w0.pois) === outR3(w.pois) && outR3(w0.ex.pois) === outR3(w.ex.pois) && w0.gates.length === w.gates.length;
  rows.push(r);
}
console.log('Node · 8 semillas');
console.table(rows.map((r) => ({ seed: r.seed, refugios: r.n, tipos: r.types, lejos0: r.far0, lejos1: r.far1, docs: r.docs.length, sellos: r.sellos.length, carteles: r.signs.length, falsos: r.signs.filter((q) => !q.truth).length, rastros: r.marks.length })));
ok(rows.every((r) => r.types === 7), 'las siete clases de refugio en cada partida', rows.map((r) => r.types).join(','));
ok(rows.every((r) => r.far0 <= COVER && r.far1 <= COVER), `ningún punto de la R3 ni del piso 2 a más de ${COVER} u andando de un refugio`, rows.map((r) => `${r.far0}/${r.far1}`).join(' '));
ok(rows.every((r) => !r.bad.length), 'todos sobre suelo, fuera del agua, alcanzables y con estado coherente', rows.flatMap((r) => r.bad).slice(0, 4));
ok(rows.every((r) => r.docs.length === DOCUMENTS.length && new Set(r.docs.map((q) => q.doc)).size === DOCUMENTS.length), `los ${DOCUMENTS.length} documentos de la Vigilia, sin repetir`, rows.map((r) => r.docs.length).join(','));
ok(rows.every((r) => r.sellos.length >= 15 && r.tiers[0] != null && r.tiers[1] != null && r.tiers[0] < r.tiers[1] && (r.tiers[2] == null || r.tiers[1] < r.tiers[2])), 'el Sello: más hondo cuanto más cerca de la bajada', rows.map((r) => r.tiers.map((v) => (v == null ? '-' : Math.round(v))).join('<')).join(' '));
ok(rows.every((r) => !r.signBad.length && r.signs.some((q) => q.truth) && r.signs.some((q) => !q.truth)), 'carteles: los verdaderos apuntan por el camino más corto, los falsos en contra', rows.flatMap((r) => r.signBad).slice(0, 4));
ok(rows.every((r) => r.signs.some((q) => q.about === 'bajada' && !q.truth)), 'cerca de la bajada hay carteles de «SALIDA» que alejan de ella');
ok(rows.every((r) => r.marks.length >= 3), 'rastros: huellas que bajan, huellas que suben, huesos y tajos', rows.map((r) => r.marks.map((q) => q.rk).join('+')).join(' '));
ok(rows.every((r) => r.same), 'misma semilla ⇒ mismos refugios y relatos');
ok(rows.every((r) => r.r12), 'la R1 y la R2 no cambian (misma rejilla y mismos puntos fuera de la R3)');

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
await page.type('#inpName', 'Vigilia').catch(() => {});
await page.evaluate(() => document.getElementById('btnStart')?.click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1000; });
await new Promise((r) => setTimeout(r, 800));

const B = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, p = g.player, L = w.refugios, out = {};
  const toasts = []; const t0 = g.toast?.bind(g); g.toast = (m, d) => { toasts.push(m); return t0?.(m, d); };
  for (const gr of g.grievers) { gr.parked = true; }
  const at = (q, dx = 0, dy = 0) => { p.floor = q.floor; p.x = q.x + dx; p.y = q.y + dy; p.vx = p.vy = 0; p.crouch = false; g.update(1 / 60); };
  out.layer = !!L && !!g.refugios;
  // 1) un refugio por reparar: examinar, faltan materiales, reparar, protege
  const sh = L.list.find((q) => q.state === 'reparar' && !q.hollow);
  at(sh, 0.4, 0.3);
  out.hint1 = g.refugios.hint();
  out.refBefore = !!g.wx.refugeAt(sh.floor, sh.x, sh.y);
  g.interact();
  out.seen = !!g.wx.state.ref.seen[sh.id];
  out.hint2 = g.refugios.hint();
  p.mats = {}; g.interact(); out.lackMsg = toasts.at(-1);
  p.mats = { madera: 9, fibra: 9, piedra: 9 };
  g.interact();
  out.fixed = sh.state === 'seguro' && sh.kind === 'refuge' && !!g.wx.state.ref.fixed[sh.id];
  out.refAfter = !!g.wx.refugeAt(sh.floor, sh.x, sh.y);
  out.matsLeft = { ...p.mats };
  out.services = g.refugios.services(sh.id);
  out.shId = sh.id;
  // 2) escondite: sólo cubre agachado
  const es = L.list.find((q) => q.rtype === 'escondite');
  at(es, 0.2, 0.2);
  out.hideStand = !!g.wx.refugeAt(es.floor, es.x, es.y);
  p.crouch = true; out.hideCrouch = !!g.wx.refugeAt(es.floor, es.x, es.y); p.crouch = false;
  // 3) refugio seguro sin fuego: descanso «en el refugio»
  const nf = L.list.find((q) => q.state === 'seguro' && q.fire === false && !q.hollow);
  if (nf) { at(nf, 0.3, 0.3); g.wx.state.ref.seen[nf.id] = 1; out.restHint = g.pk?.hint?.() || ''; }
  // 4) leer: un documento, un sello y un cartel
  const read = (kind) => {
    const q = w.ex.pois.find((o) => o.kind === kind && !o.secret);
    if (!q) return null;
    const back = q.face ? [[-q.face[0] * 0.9, -q.face[1] * 0.9], [-q.face[0] * 1.3, -q.face[1] * 1.3]] : [];
    for (const [dx, dy] of [...back, [0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6], [0.9, 0.9], [-0.9, -0.9]]) {
      if (w.circleBlocked(q.floor, q.x + dx, q.y + dy, 0.4)) continue;
      at(q, dx, dy); break;
    }
    const n0 = toasts.length; const h = g.disc.hint(); g.interact();
    return { hint: h, done: !!g.wx.state.ex.done[q.id], toast: toasts.slice(n0).find((m) => m.includes(q.text.slice(0, 20))) || toasts.at(-1) || '' };
  };
  out.doc = read('documento'); out.sello = read('sello'); out.cartel = read('cartel'); out.rastro = read('rastro');
  out.toasts = toasts.slice(-3);
  return out;
});
ok(B.layer, 'la capa y el juego de refugios existen en la partida');
ok(/examinar/.test(B.hint1) && !B.refBefore, 'un refugio por reparar: se examina y todavía no protege', B.hint1);
ok(B.seen && /reparar/.test(B.hint2) && /faltan/i.test(B.lackMsg || ''), 'después pide materiales y dice cuáles faltan', `${B.hint2} · ${B.lackMsg}`);
ok(B.fixed && B.refAfter && Object.values(B.matsLeft).some((v) => v < 9), 'con materiales se repara (se gastan) y ya protege', B.matsLeft);
ok(Array.isArray(B.services) && B.services.includes('noche') && B.services.includes('dormir'), 'el refugio declara sus servicios (ganchos para la supervivencia)', B.services);
ok(!B.hideStand && B.hideCrouch, 'el escondite sólo cubre agachado', { de_pie: B.hideStand, agachado: B.hideCrouch });
ok(!B.restHint || /refugio/.test(B.restHint), 'sin fuego, el descanso es «en el refugio»', B.restHint);
ok(B.doc?.done && /documento/.test(B.doc.hint) && /«/.test(B.doc.toast), 'se lee un documento de la Vigilia', B.doc);
ok(B.sello?.done && B.cartel?.done && B.rastro?.done, 'se examinan el Sello, un cartel y un rastro', [B.sello?.hint, B.cartel?.hint, B.rastro?.hint]);

// guardar → cargar
const S = await page.evaluate(async (shId) => {
  const g = window.__maze.game;
  const { snapshot, restoreRun } = await import('/src/save.js');
  const snap = JSON.parse(JSON.stringify(snapshot(g)));
  await restoreRun(g, snap);
  await new Promise((r) => setTimeout(r, 400));
  const q = g.world.refugios.list.find((o) => o.id === shId);
  return { inSave: !!snap.wx?.ref?.fixed?.[shId], fixed: q?.state === 'seguro' && q?.kind === 'refuge', seen: !!g.wx.state.ref.seen[shId] };
}, B.shId).catch((e) => ({ err: String(e) }));
ok(S.inSave && S.fixed && S.seen, 'guardar → cargar: el refugio reparado sigue reparado', S);
// partida antigua sin «ref»
const O = await page.evaluate(async () => {
  const g = window.__maze.game;
  const { snapshot, restoreRun } = await import('/src/save.js');
  const snap = JSON.parse(JSON.stringify(snapshot(g))); delete snap.wx.ref;
  await restoreRun(g, snap);
  await new Promise((r) => setTimeout(r, 300));
  return { ok: !!g.wx.state && typeof g.refugios.st === 'object', fixed: g.world.refugios.list.filter((q) => q.repaired).length };
}).catch((e) => ({ err: String(e) }));
ok(O.ok && O.fixed === 0, 'una partida sin datos de refugios carga (todo por reparar como al principio)', O);

// mobiliario dibujado + capturas de cada clase
const shots = [];
for (const type of Object.keys(REFUGE_TYPES)) {
  const res = await page.evaluate(async (type) => {
    const g = window.__maze.game, w = g.world, p = g.player;
    const q = w.refugios.list.find((o) => o.rtype === type && !o.hollow) || w.refugios.list.find((o) => o.rtype === type);
    if (!q) return { none: true };
    if (q.secret) { const sec = w.ex.secrets.find((s) => s.id === q.secret); if (sec) g.disc._openSecret?.(sec, true); }
    const a = Math.PI / 2 - q.rot;   // delante del refugio, mirando hacia él
    let best = null;
    for (let d = 4.2; d >= 1.6; d -= 0.4) { const x = q.x + Math.cos(a) * d, y = q.y + Math.sin(a) * d; if (!w.circleBlocked(q.floor, x, y, 0.4)) { best = [x, y]; break; } }
    if (!best) best = [q.x + 0.5, q.y + 0.5];
    p.floor = q.floor; p.x = best[0]; p.y = best[1]; p.vx = p.vy = 0;
    p.dir = p.body = Math.atan2(q.y - p.y, q.x - p.x);
    g.isNight = false;
    const R = g.renderer;
    for (let i = 0; i < 90; i++) { g.update(1 / 30); R.render?.(g, 1 / 30); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); }
    let found = false;
    R.scene.traverse((o) => { if (o.userData?.refugio && o.userData?.poi?.id === q.id) found = true; });
    // captura: desde donde está el corredor, a 2,4 m de altura, mirando al refugio
    g.pause?.(); const cam = R.camera; cam.position.set(p.x, 2.4, p.y); cam.lookAt(q.x, 0.4, q.y); cam.updateMatrixWorld();
    R.renderer.setPixelRatio(1); R.renderer.render(R.scene, cam);
    const url = R.renderer.domElement.toDataURL('image/jpeg', 0.85); g.resume?.();
    return { id: q.id, found, hasScene: true, url };
  }, type);
  if (!res.none) { writeFileSync(`docs/exp01b/refugio-${type}.jpg`, Buffer.from(res.url.split(',')[1], 'base64')); shots.push(type); }
  if (res.hasScene) ok(res.found, `se dibuja el mobiliario: ${REFUGE_TYPES[type].name}`, res.id);
}
ok(shots.length === 7, 'capturas de las siete clases (docs/exp01b/refugio-*.jpg)', shots.join(','));
ok(errors.length === 0, 'sin errores de JavaScript', errors.slice(0, 5));
console.log(`refugios: ${okN} bien, ${bad} mal`);
await browser.close();
process.exit(bad ? 1 : 0);
