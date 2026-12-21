/* EXP-01 · §2–§3, §6, §7 · Espacios interiores (huecos tallados en la masa).

   Comprueba, en Node:
     - determinista (misma semilla → mismos huecos) y Región 1 sin tocar;
     - reparto por clases, sin solaparse con nada, todo dentro de muro alto;
     - el portón enrasado: casilla entera sólida (colisión, cámara, sonido).
   En el navegador (partida nueva, SwiftShader):
     - la cara enrasada tapa la boca: un rayo desde el pasillo choca en el
       plano del muro (no hay entrante que delate la sala);
     - el minimapa no ve la sala; el tesoro de dentro no se ofrece por la pared;
     - al abrirlo: la cara desaparece, se puede entrar, el tesoro se coge;
     - el refugio lleva su marca ⌂ en el mapa solo tras descubrirlo;
     - guardar y continuar: el hueco sigue abierto y descubierto.
   Capturas antes/después en docs/exp01/espacios/.

   Uso: node tools/test-hollows.mjs [http://127.0.0.1:8010/] */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { World } from '../src/world.js';
import { sphereSolid } from '../src/camvol.js';
import { pathBetween } from '../src/acoustics.js';

const BASE = process.argv[2] || 'http://127.0.0.1:8010/';
const OUT = 'docs/exp01/espacios';
let okN = 0, bad = 0;
const ok = (c, m, d = '') => { if (c) okN++; else bad++; console.log(`${c ? '✅' : '❌'} ${m}${d !== '' ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); };

/* ------------------------------------------------------------------ Node */
const DIL = 6;
for (const seed of [20261105, 777777, 1234]) {
  World.noHollows = true; const a0 = new World(seed); World.noHollows = false;
  const a = new World(seed), b = new World(seed);
  const sig = (w) => JSON.stringify(w.hollows.list.map((h) => [h.id, h.cls, h.cells, h.doors]));
  ok(sig(a) === sig(b), `[${seed}] determinista`, `${a.hollows.list.length} huecos`);
  // la Región 1: idéntica con y sin huecos salvo las casillas de su capa (EXP-01B.1)
  let diff = 0, layer = 0;
  for (const f of [0, 1]) for (let y = 0; y < a.r1.lh * DIL; y++) for (let x = 0; x < a.r1.lw * DIL; x++) { const i = y * a.W + x; if (a.grid[f][i] !== a0.grid[f][i]) { if (a.r1Hollow.cells.has(f * 1e7 + i)) layer++; else diff++; } }
  ok(diff === 0, `[${seed}] Región 1: fuera de su capa de espacios, nada cambia`, `${diff} casillas distintas, ${layer} de la capa`);
  const r1l = a.r1Hollow.list;
  ok(r1l.length >= 3, `[${seed}] la Región 1 tiene espacios interiores`, r1l.map((h) => `${h.id}:${h.cls}`).join(' '));
  ok(a.lgrid[0].every((v, i) => v === a0.lgrid[0][i]) && a.lgrid[1].every((v, i) => v === a0.lgrid[1][i]), `[${seed}] la rejilla lógica de la R1 (navegación y reparto de siempre) no cambia`);
  ok(Object.keys(a0.cellsByRegion[0]).every((r) => (a0.cellsByRegion[0][r] || []).length === (a.cellsByRegion[0][r] || []).length), `[${seed}] el reparto de celdas de la R1 (objetos y Grievers) no cambia`);
  // de noche el laberinto se mueve: la capa sigue intacta tras mover cada sector
  const m = new World(seed);
  const snap = () => [...m.r1Hollow.cells].map((k) => m.grid[Math.floor(k / 1e7)][k % 1e7]).join('');
  const before = snap();
  for (const sct of [1, 2, 3, 4, 5, 6, 7, 8]) m.reshuffleSector(sct, seed + sct * 7919);
  ok(snap() === before, `[${seed}] el laberinto se mueve de noche y los espacios de la R1 siguen intactos`);
  // nada fuera de los huecos cambia
  let other = 0; const mine = new Set();
  for (const h of a.hollows.list) for (const [lx, ly] of [...h.cells, ...h.doors]) mine.add(`${h.floor}:${lx}:${ly}`);
  for (const f of [0, 1]) for (let i = 0; i < a.grid[f].length; i++) if (a.grid[f][i] !== a0.grid[f][i]) { const x = i % a.W, y = (i - x) / a.W; if (!mine.has(`${f}:${Math.floor(x / DIL)}:${Math.floor(y / DIL)}`)) other++; }
  ok(other === 0, `[${seed}] solo cambian las casillas de los huecos (pasillos, objetos y posiciones intactos)`, `${other} fuera`);
  const cls = {}; for (const h of a.hollows.list) cls[h.cls] = (cls[h.cls] || 0) + 1;
  const st = a.hollows.stats;
  ok(a.hollows.list.length >= 12 && (st.byClass.solido || 0) > st.picked * 0.4, `[${seed}] reparto: la mayoría se queda maciza, el resto en salas, refugios, cámaras…`, { elegidos: st.picked, ...st.byClass });
  // cada portón enrasado: casilla entera sólida en colisión, cámara y sonido
  let leak = 0, snd = [];
  for (const h of a.hollows.list) {
    const sec = a.ex.secrets.find((s) => s.hollowId === h.id), g = a.gates[sec.gate];
    for (const [u, v] of [[0.3, 0.3], [3, 3], [5.7, 5.7], [0.3, 5.7], [5.7, 0.3]]) {
      if (!a.circleBlocked(g.floor, g.x + u, g.y + v, 0.2)) leak++;
      if (!sphereSolid(a, g.floor, g.x + u, 1.5, g.y + v, 0.2)) leak++;
    }
    const [ox, oy] = sec.outer, [ix, iy] = sec.inner;
    snd.push(pathBetween(a, g.floor, ox, oy, ix, iy).dampingDb);
  }
  ok(leak === 0, `[${seed}] portón cerrado = muro macizo (colisión y cámara en toda la casilla)`, `${leak} fugas`);
  ok(snd.every((d) => d > 14 + 6), `[${seed}] el sonido del pasillo a la sala se atenúa como un muro, no como una puerta`, `mín ${Math.min(...snd).toFixed(1)} dB`);
}

/* ------------------------------------------------------------- navegador */
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 800, height: 450 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Exploradora'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = g.player.maxHealth = 1000; });
await new Promise((r) => setTimeout(r, 800));

// utilidades de página
await page.evaluate(() => {
  const g = window.__maze.game;
  window.__H = {
    tick(n, dt = 1 / 30) { for (let i = 0; i < n; i++) { g.update(dt); g.renderer.render?.(g, dt); } },
    calm() { for (const gr of g.grievers) { gr.x += 5000; gr.parked = true; } },
    sec(h) { return g.world.ex.secrets.find((s) => s.hollowId === h.id); },
    // delante de la cara enrasada, a 2,5 u, mirándola
    face(h, k = 0) {
      const w = g.world, sec = this.sec(h), gt = w.gates[sec.gate], [dx, dy] = gt.face, p = g.player;
      const fx = dx > 0 ? gt.x + 6 : dx < 0 ? gt.x : gt.x + 3, fy = dy > 0 ? gt.y + 6 : dy < 0 ? gt.y : gt.y + 3;
      p.floor = gt.floor; p.x = fx + dx * 2.5; p.y = fy + dy * 2.5; p.vx = p.vy = 0;
      p.dir = p.body = Math.atan2(-dy, -dx); p.pitch = 0;
      return { gt, fx, fy, dx, dy };
    },
    // rayo a la altura de los ojos desde el pasillo hacia la boca: ¿a qué distancia choca?
    async ray(h) {
      const THREE = await import('/vendor/three.module.js');
      const w = g.world, sec = this.sec(h), gt = w.gates[sec.gate], [dx, dy] = gt.face;
      const fx = dx > 0 ? gt.x + 6 : dx < 0 ? gt.x : gt.x + 3, fy = dy > 0 ? gt.y + 6 : dy < 0 ? gt.y : gt.y + 3;
      const meshes = [];
      for (const L of g.renderer.stream.loaded.values()) for (const m of L.meshes) if (m.visible !== false) meshes.push(m);
      g.renderer.scene.updateMatrixWorld(true);
      const out = [];
      for (const off of [-1.8, 0, 1.8]) for (const hy of [0.6, 1.6, 3.0]) {
        const ox = fx + dx * 2.5 + (dy ? off : 0), oz = fy + dy * 2.5 + (dx ? off : 0);
        const rc = new THREE.Raycaster(new THREE.Vector3(ox, hy, oz), new THREE.Vector3(-dx, 0, -dy), 0, 30);
        const hit = rc.intersectObjects(meshes, false).find((x) => x.object.visible && x.object.parent?.visible !== false);
        out.push(hit ? +hit.distance.toFixed(3) : null);
      }
      return out;
    },
    veneers(h) {
      const sec = this.sec(h), gt = g.world.gates[sec.gate], out = [];
      for (const L of g.renderer.stream.loaded.values()) for (const v of L.veneers || []) if (v.userData.veneer === gt) out.push(v.visible);
      return out;
    },
  };
});

const pick = await page.evaluate(() => {
  const w = window.__maze.game.world, H = w.hollows;
  if (!H) return null;
  const one = H.list.find((h) => h.doors.length === 1 && h.cls !== 'refugio') || H.list[0];
  const ref = H.list.find((h) => h.cls === 'refugio');
  const pas = H.list.find((h) => h.doors.length === 2);
  const r1 = H.list.find((h) => h.r1 && h.doors.length === 1);
  return { n: H.list.length, ids: [one?.id, ref?.id, pas?.id], one: one && H.list.indexOf(one), ref: ref && H.list.indexOf(ref), pas: pas ? H.list.indexOf(pas) : -1, r1: r1 ? H.list.indexOf(r1) : -1, r1id: r1?.id };
});
ok(pick && pick.n > 0, 'la partida tiene espacios interiores', pick);

const probe = async (pick) => page.evaluate(async (pick) => {
  const g = window.__maze.game, w = g.world, D = g.disc, H = window.__H, p = g.player;
  const out = {};
  H.calm();
  const h = w.hollows.list[pick.one], sec = H.sec(h), gt = w.gates[sec.gate];
  H.face(h); H.tick(40);
  out.closed = { hidden: gt.hidden, open: gt.open, flush: gt.flush };
  out.veneerClosed = H.veneers(h);
  out.rayClosed = await H.ray(h);
  // minimapa: desde el pasillo, en las 8 direcciones
  for (let k = 0; k < 8; k++) { p.dir = k * Math.PI / 4; g.minimap.reveal(g); }
  H.face(h);
  const [rx, ry] = h.cells[0];
  out.roomUnseen = !g.minimap.seen[h.floor][(ry * 6 + 3) * w.W + rx * 6 + 3];
  out.hiddenOnMap = !!g.wx?.hiddenDoorAt(gt.floor, (gt.y + 3) * w.W + gt.x + 3);
  // el tesoro de dentro no se ofrece a través del muro
  const cache = w.ex.pois.find((q) => q.hollow === h.id && (q.kind === 'cache' || q.kind === 'vault'));
  out.hintClosed = D.hint() || '';
  out.cacheThroughWall = /cofre|alijo|tesoro|cámara/i.test(out.hintClosed) && !/muro|pared|grieta|piedra/i.test(out.hintClosed);
  // descubrirlo: examinar el muro desde el pasillo (el mismo camino que el jugador)
  const trig = w.ex.pois.find((q) => q.kind === 'secret' && q.secret === sec.id);
  p.x = trig.x; p.y = trig.y; p.floor = trig.floor; H.tick(2);
  let used = false;
  for (let k = 0; k < 12 && !D.st.done[sec.id]; k++) { used = D.interact() || used; H.tick(4); }
  if (!D.st.done[sec.id]) D._openSecret(sec);      // algunas clases piden varios gestos; la apertura es la misma
  out.byTouch = used;
  H.face(h); H.tick(150);
  out.opened = { hidden: gt.hidden, open: +gt.open.toFixed(2), done: !!D.st.done[sec.id] };
  out.veneerOpen = H.veneers(h);
  out.rayOpen = await H.ray(h);
  // se puede entrar: del pasillo al centro de la sala sin chocar
  const [ix, iy] = sec.inner, [ox, oy] = sec.outer;
  let blocked = 0;
  for (let t = 0; t <= 1; t += 0.02) if (w.circleBlocked(h.floor, ox + (ix - ox) * t, oy + (iy - oy) * t, 0.4)) blocked++;
  out.walkIn = blocked;
  // el tesoro, dentro
  if (cache) { p.x = cache.x; p.y = cache.y + 0.8; H.tick(2); out.cacheTaken = !!D.interact() || !!D.st.done[cache.id]; }
  // refugio: la marca ⛺ en el mapa solo tras abrirlo
  if (pick.ref != null) {
    const r = w.hollows.list[pick.ref], rs = H.sec(r);
    const draw = () => {
      // sólo las marcas sobre ESTE refugio (la sonda de la R1, que va antes, puede haber abierto otro)
      const txt = []; const ctx = { save() {}, restore() {}, fillText(t, x, y) { if (Math.hypot(x - r.inner[0], y - r.inner[1]) < 2) txt.push(t); }, set font(v) {}, set fillStyle(v) {}, set textAlign(v) {}, set textBaseline(v) {} };
      const seen = { [r.floor]: new Uint8Array(w.W * w.H).fill(1) };
      D.drawMap(ctx, g, (x) => x, (y) => y, 1, seen, r.floor, true);
      return txt.filter((t) => t === '⌂').length / 2;   // sombra + tinta = una marca
    };
    out.refBefore = draw();
    D._openSecret(rs, true);
    out.refAfter = draw();
  }
  // pasadizo: dos bocas, cada una con su secreto
  if (pick.pas >= 0) { const ps = w.hollows.list[pick.pas]; out.pasGates = w.ex.secrets.filter((s) => s.hollowId === ps.id).length; }
  return out;
}, pick);
// EXP-01B.1: primero un espacio de la Región 1 (capa nueva), luego el de la expansión
ok(pick.r1 >= 0, 'hay un espacio interior en la Región 1', pick.r1id);
const R1 = pick.r1 >= 0 ? await probe({ one: pick.r1, ref: null, pas: -1 }) : null;
const R = await probe(pick);

console.log(JSON.stringify(R1));
if (R1) {
  ok(R1.closed.hidden && R1.closed.open === 0 && R1.closed.flush, 'R1: el portón empieza oculto, cerrado y enrasado');
  ok(R1.veneerClosed.length >= 1 && R1.veneerClosed.every(Boolean), 'R1: la cara de muro enrasada está puesta', R1.veneerClosed);
  ok(R1.rayClosed.every((d) => d != null && Math.abs(d - 2.5) < 0.06), 'R1: desde el pasillo la boca está a ras del muro', R1.rayClosed);
  ok(R1.roomUnseen && R1.hiddenOnMap, 'R1: ni el minimapa ni el mapa la delatan', { roomUnseen: R1.roomUnseen, hiddenOnMap: R1.hiddenOnMap });
  ok(R1.opened.done && !R1.opened.hidden && R1.opened.open > 0.95 && R1.veneerOpen.every((v) => !v), 'R1: al descubrirla se abre y la cara desaparece', R1.opened);
  ok(R1.rayOpen.some((d) => d == null || d > 3.5) && R1.walkIn === 0, 'R1: la mirada y el paso entran en la sala', { ray: R1.rayOpen, walkIn: R1.walkIn });
}
console.log(JSON.stringify(R));
ok(R.closed.hidden && R.closed.open === 0 && R.closed.flush, 'el portón empieza oculto, cerrado y enrasado');
ok(R.veneerClosed.length >= 1 && R.veneerClosed.every(Boolean), 'la cara de muro enrasada está puesta', R.veneerClosed);
ok(R.rayClosed.every((d) => d != null && Math.abs(d - 2.5) < 0.06), 'desde el pasillo la boca está a ras del muro (sin entrante que la delate)', R.rayClosed);
ok(R.roomUnseen, 'el minimapa no ve la sala a través del muro');
ok(R.hiddenOnMap, 'el mapa pinta el portón como muro');
ok(!R.cacheThroughWall, 'el tesoro de dentro no se ofrece a través de la pared', R.hintClosed);
ok(R.opened.done && !R.opened.hidden && R.opened.open > 0.95, 'al descubrirlo se abre y queda registrado', R.opened);
ok(R.veneerOpen.length >= 1 && R.veneerOpen.every((v) => !v), 'abierto, la cara enrasada desaparece', R.veneerOpen);
ok(R.rayOpen.some((d) => d == null || d > 3.5), 'abierto, la mirada entra en la sala', R.rayOpen);
ok(R.walkIn === 0, 'se puede entrar del pasillo al centro de la sala', `${R.walkIn} pasos bloqueados`);
if (R.cacheTaken !== undefined) ok(R.cacheTaken, 'el tesoro de dentro se coge');
if (R.refBefore !== undefined) ok(R.refBefore === 0 && R.refAfter === 1, 'el refugio lleva su marca ⌂ en el mapa solo tras descubrirlo (distinta del ⛺ de los campamentos)', { antes: R.refBefore, después: R.refAfter });
if (R.pasGates !== undefined) ok(R.pasGates === 2, 'el pasadizo secreto tiene dos bocas', R.pasGates);

// capturas antes/después (desde el pasillo, mirando la boca)
const shot = async (name, open) => {
  const url = await page.evaluate((pick, open) => {
    const g = window.__maze.game, H = window.__H, w = g.world;
    const h = w.hollows.list[pick.one], sec = H.sec(h), gt = w.gates[sec.gate];
    if (!open) { gt.open = gt.target = 0; gt.hidden = true; } else { gt.target = 1; gt.open = 1; gt.hidden = false; }
    g.renderer.renderer.setPixelRatio(1);
    const { dx, dy, fx, fy } = H.face(h); g.player.x += dx * 3; g.player.y += dy * 3;
    H.tick(30);
    g.pause?.();
    // cámara fija a la altura de los ojos, a 5,5 u de la boca, mirándola de frente
    // (la del juego sigue al personaje; aquí interesa ver la pared)
    const R = g.renderer, cam = R.camera;
    cam.position.set(fx + dx * 5.5 + dy * 1.2, 1.7, fy + dy * 5.5 + dx * 1.2);
    cam.lookAt(fx - dx * 0.5, 2.0, fy - dy * 0.5);
    R.charGroup && (R.charGroup.visible = false);
    cam.updateMatrixWorld(); R.renderer.render(R.scene, cam);
    // se lee el lienzo en la misma tarea (el bucle del juego dibujaría encima)
    return R.renderer.domElement.toDataURL('image/jpeg', 0.8);
  }, pick, open);
  writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
};
await shot('boca_cerrada', false);
await shot('boca_abierta', true);
// restaurar el estado real (abierto) antes de guardar
await page.evaluate(() => { const g = window.__maze.game; g.resume?.(); g.state = 'play'; g.saveNow(); });

// guardar y continuar: sigue descubierto y abierto
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 60000 });
await page.evaluate(() => document.getElementById('btnContinue')?.click());
await page.waitForFunction(() => window.__maze.game.state === 'play' && window.__maze.game.world?.hollows, { timeout: 60000 }).catch(() => {});
await new Promise((r) => setTimeout(r, 800));
const S = await page.evaluate((pick) => {
  const g = window.__maze.game, w = g.world, h = w.hollows?.list[pick.one];
  if (!h) return null;
  const sec = w.ex.secrets.find((s) => s.hollowId === h.id), gt = w.gates[sec.gate];
  for (let i = 0; i < 60; i++) g.update(1 / 30);
  return { id: h.id, done: !!g.disc.st.done[sec.id], hidden: gt.hidden, open: +gt.open.toFixed(2), blocked: w.circleBlocked(gt.floor, gt.x + 3, gt.y + 3, 0.4) };
}, pick);
ok(S && S.id === pick.ids[0] && S.done && !S.hidden && S.open > 0.95 && !S.blocked, 'guardar y continuar: el espacio sigue descubierto y abierto', S);
ok(errors.length === 0, 'sin errores de JavaScript', errors.slice(0, 5));
await browser.close();
console.log(`\n${okN} correctas, ${bad} fallidas`);
process.exit(bad ? 1 : 0);
