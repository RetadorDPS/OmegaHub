/* V19 — pruebas de la fase «la película completa» en el juego real:
   1 El Acantilado (vacío, losas, Agujero alcanzable, nunca se mueve)
   2 Caída: andando el borde frena; corriendo se cae y se muere
   3 Secuencia de sectores: orden, noches, amanecer, códigos y panel
   4 Cuenta atrás de las puertas con ruta hasta el Área
   5 Ilan: reclutar, seguir, caer, levantar, morir (Muro de los Nombres)
   6 Asedio del Área: condición, puertas abiertas, oleadas y amanecer
   7 Guardado y carga de todo lo anterior
   El juego se avanza a mano (g.update con dt fijo) para que sea
   reproducible; el arnés sólo coloca al jugador y lee el estado.
   Requiere servidor en :8010. Uso: node tools/test-v19.mjs */
import puppeteer from 'puppeteer-core';

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
await page.setViewport({ width: 800, height: 400 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'V19');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });

await page.evaluate(async () => {
  const W = await import('/src/world.js');
  const g = window.__maze.game;
  g.skipIntro(true);
  g.pause();
  window.__W = W;
  // avanza el juego a mano (dt fijo); el jugador puede ser inmortal
  window.__step = (sec, immortal = true) => {
    for (let k = 0; k < sec / 0.05; k++) {
      if (g.state === 'dead' || g.state === 'win') break;
      g.state = 'play';
      if (immortal) g.player.health = 1e9;
      g.update(0.05);
    }
    if (immortal && g.state !== 'dead') g.player.health = g.player.maxHealth;
    if (g.state === 'play') g.state = 'paused';
  };
});

// ---------------------------------------------------------------- 1
const r1 = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, W = window.__W, T = W.T;
  const c = w.cliff, gr = w.grid[0];
  let voids = 0, slabs = 0;
  for (let y = c.rect.y0; y < c.rect.y1; y++) for (let x = c.rect.x0; x < c.rect.x1; x++) {
    const v = gr[y * w.W + x];
    if (v === T.VOID) voids++;
    else if (v !== T.WALL && w.isSlab(x, y)) slabs++;
  }
  // BFS a pie (el vacío bloquea) desde el spawn hasta el Agujero
  const seen = new Uint8Array(w.W * w.H), q = [Math.floor(w.spawn.y) * w.W + Math.floor(w.spawn.x)];
  seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % w.W, y = (i / w.W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, j = ny * w.W + nx;
      if (nx < 0 || ny < 0 || nx >= w.W || ny >= w.H || seen[j] || w.isBlocked(0, nx, ny)) continue;
      seen[j] = 1; q.push(j);
    }
  }
  const hole = seen[Math.floor(c.hole.y) * w.W + Math.floor(c.hole.x)] === 1;
  const panel = seen[Math.floor(c.panel.y) * w.W + Math.floor(c.panel.x)] === 1;
  const noMove = w.reshuffleSector(w.exitBlock.sector, 1234) === null;
  const meshes = []; g.renderer.floorGroups[0].traverse((o) => { if (o.name === 'cliff') meshes.push(o); });
  return { voids, slabs, hole, panel, noMove, region: w.regionLabel(0, c.hole.x, c.hole.y), cliff3d: meshes.length };
});
t('Acantilado: vacío y losas en la franja', r1.voids > 500 && r1.slabs > 80, `vacío ${r1.voids} celdas, losas ${r1.slabs}`);
t('Acantilado: el Agujero y el panel se alcanzan a pie desde el Área', r1.hole && r1.panel);
t('Acantilado: su sector nunca se reorganiza', r1.noMove);
t('Acantilado: rótulo y escena 3D', /El Acantilado/.test(r1.region) && r1.cliff3d === 1, r1.region);

// ---------------------------------------------------------------- 2
const r2 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, c = g.world.cliff, w = g.world;
  const top = c.side === 'top', out = top ? -1 : 1;
  // cornisa, mirando al vacío, en un punto sin losa delante
  let x = null;
  for (let xx = c.rect.x0 + 8; xx < c.rect.x1 - 8; xx++) {
    let free = true;
    for (let u = 1; u < 4; u++) if (w.grid[0][(c.edge + out * u) * w.W + xx] !== window.__W.T.VOID) free = false;
    if (free) { x = xx + 0.5; break; }
  }
  const input = g.input;
  const reset = () => { p.x = x; p.y = c.ledgeY - out * 1.5; p.dir = top ? -Math.PI / 2 : Math.PI / 2; p.vx = p.vy = 0; p.fall = null; p.fallY = 0; p.health = p.maxHealth; };
  reset();
  // andar (empuje corto del joystick) 3 s hacia el vacío
  input.moveY = -0.4; input.moveX = 0; input.run = false; input.stickId = 1; input.stickPush = 0.3;
  window.__step(3);
  const walkFell = !!p.fall, walkEdge = Math.abs(p.y - c.ledgeY);
  reset();
  input.stickPush = 1; input.run = true; input.moveY = -1;
  window.__step(0.8);
  const runFell = !!p.fall;
  input.moveY = 0; input.run = false; input.stickPush = 0; input.stickId = null;
  window.__step(2, false);
  return { walkFell, walkEdge: walkEdge.toFixed(2), runFell, dead: g.state === 'dead' };
});
t('Caída: andando, el borde te frena', !r2.walkFell, `a ${r2.walkEdge} u del centro de la cornisa`);
t('Caída: corriendo hacia el vacío, caes', r2.runFell);
t('Caída: la caída es mortal', r2.dead);

// revivir y seguir
await page.evaluate(() => { const g = window.__maze.game; g.revivesLeft = Math.max(1, g.revivesLeft || 0); g.revive(); g.pause(); });

// ---------------------------------------------------------------- 3
const r3 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.seq, w = g.world;
  const order = s.order.slice();
  const distinct = new Set(order).size === 6 && !order.includes(w.exitBlock.sector);
  // primera noche: el sector movido es el primero de la secuencia
  const p = g.player, c = g.camp; p.floor = 0; p.x = c.fire.x + 2; p.y = c.fire.y + 2;
  g.dayCount = 0; g.cycleT = 590; g.isNight = false; g.reshuffleNight = -1;
  window.__step(80);
  const moved = g.seqMoves[0]?.sector;
  window.__step(130);   // amanece
  const knownAfterDawn = g.seqKnown.slice();
  // un código revela las dos primeras que falten
  const it = g.items.find((i) => i.type === 'code');
  const before = s.knownCount();
  g.pickup(it);
  const afterCode = s.knownCount();
  // panel: secuencia equivocada → alarma; correcta → victoria
  const cl = w.cliff;
  p.x = cl.panel.x; p.y = cl.panel.y - (cl.face || 1) * -1.2;
  p.x = cl.panel.x; p.y = cl.panel.y + (cl.side === 'top' ? 1.2 : -1.2);
  const near = g.nearSeqPanel();
  g.state = 'play'; g.interact();
  const opened = !document.getElementById('panelSeq').classList.contains('hidden');
  const wrong = order.slice().reverse();
  for (const k of wrong) s.press(k);
  s.submit();
  const alarm = g.noise.list.some((n) => n.type === 'alarm');
  const stillPlaying = g.state !== 'win';
  return { distinct, order, moved, first: order[0], knownAfterDawn, before, afterCode, near, opened, alarm, stillPlaying };
});
t('Secuencia: 6 sectores distintos sin el del Acantilado', r3.distinct, r3.order.join('·'));
t('Secuencia: la 1.ª noche se mueve el 1.º de la secuencia', r3.moved === r3.first, `movido ${r3.moved}, esperado ${r3.first}`);
t('Secuencia: al amanecer se aprende esa posición', r3.knownAfterDawn[0] === true);
t('Secuencia: un código revela dos posiciones', r3.afterCode - r3.before === 2, `${r3.before} → ${r3.afterCode}`);
t('Secuencia: el panel del Agujero se abre junto a él', r3.near && r3.opened);
t('Secuencia: una clave equivocada hace saltar la alarma y no abre', r3.alarm && r3.stillPlaying);

// ---------------------------------------------------------------- 4
const r4 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, w = g.world;
  g.ui.showPanel(null); g.seq.entry = [];
  const c = w.randCell(1, 0) || w.randCell(2, 0);
  p.floor = 0; p.x = c.x; p.y = c.y;
  g.isNight = false; g.cycleT = 600 - 45;
  window.__step(2);
  g.updateHud(0.05);
  const el = document.getElementById('doorRun');
  return { shown: !el.classList.contains('hidden'), text: el.textContent };
});
t('Cuenta atrás: aparece fuera del Área en el último minuto, con ruta', r4.shown && /se cierran en 0:4\d.*\d+ m/.test(r4.text), r4.text.trim());

// ---------------------------------------------------------------- 5
const r5 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, w = g.world, il = g.companion;
  g.isNight = false; g.cycleT = 100; g.dayCount = 1;
  for (const gr of g.grievers) gr.sleep();
  il.reset();
  p.floor = 0; p.x = il.x + 1; p.y = il.y; g.interact();
  const recruited = il.state === 'follow';
  // el jugador se va 20 u: Ilan le sigue
  const f = w.nearestFloor(0, p.x + 18, p.y + 4); p.x = f.x; p.y = f.y;
  const d0 = Math.hypot(il.x - p.x, il.y - p.y);
  window.__step(8);
  const d1 = Math.hypot(il.x - p.x, il.y - p.y);
  // un Griever pegado a él: cae
  const gv = g.grievers.find((x) => x.variant !== 'palido');
  gv.wake(il.x + 1, il.y, 99999); gv.floor = 0; gv.state = 2; gv.attackCd = 999;
  for (let k = 0; k < 400 && il.state !== 'down'; k++) { gv.x = il.x + 1; gv.y = il.y; gv.atk = null; window.__step(0.05); }
  const down = il.state === 'down';
  gv.sleep();
  // levantarlo
  p.x = il.x + 1; p.y = il.y; g.state = 'play'; g.interact(); g.state = 'paused';
  const revived = il.state === 'follow' && il.hp > 0;
  // otra vez abajo y nadie le ayuda: muere a los 30 s
  il.hurt(999);
  p.x = il.x + 30;
  window.__step(32);
  const wall = g.explore.wallNames().find((n) => n.name === 'Ilan');
  return { recruited, d0: d0.toFixed(1), d1: d1.toFixed(1), down, revived, dead: il.dead, wall: wall?.state };
});
t('Ilan: se le recluta hablando con él', r5.recruited);
t('Ilan: te sigue', +r5.d1 < 6, `${r5.d0} → ${r5.d1} u`);
t('Ilan: un Griever pegado le hace caer', r5.down);
t('Ilan: se le levanta con ⚡', r5.revived);
t('Ilan: si nadie le ayuda en 30 s, muere y se tacha en el Muro', r5.dead && r5.wall === 'dead');

// ---------------------------------------------------------------- 6
const r6 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, c = g.camp, w = g.world;
  g.siege.reset();
  p.floor = 0; p.x = c.fire.x + 3; p.y = c.fire.y + 3;
  g.dayCount = 0; g.player.codes = 0;
  const notYet = !g.siege.shouldStart();
  g.dayCount = 3;
  const yes = g.siege.shouldStart();
  g.cycleT = 598; g.isNight = false;
  window.__step(3);
  const active = g.siege.active;
  window.__step(70);
  const open = w.doors.filter((d) => d.glade).every((d) => d.open > 0.99);
  const inGlade = g.siege.list.filter((x) => !x.dead && w.regionAt(0, x.x, x.y) === 0).length;
  const wave = g.siege.wave;
  window.__step(120);
  const again = g.siege.shouldStart();
  return { again, notYet, yes, active, open, wave, inGlade, list: g.siege.list.length, ended: !g.siege.active && g.siege.done, night: g.isNight, state: g.state };
});
t('Asedio: no antes de tiempo; sí la 4.ª noche', r6.notYet && r6.yes);
t('Asedio: empieza al anochecer', r6.active);
t('Asedio: las puertas del Área siguen abiertas de noche', r6.open);
t('Asedio: las oleadas entran en el Área', r6.wave >= 2 && r6.inGlade >= 1, `oleada ${r6.wave}, ${r6.inGlade}/${r6.list} dentro`);
t('Asedio: termina al amanecer (una sola vez)', r6.ended && !r6.night && !r6.again, r6.state);

// ---------------------------------------------------------------- 7
const r7 = await page.evaluate(async () => {
  const g = window.__maze.game;
  const S = await import('/src/save.js');
  const snap = JSON.parse(JSON.stringify(S.snapshot(g, 'test')));
  const want = { known: g.seq.knownCount(), moves: g.seqMoves.length, ilanDead: g.companion.dead, siegeDone: g.siege.done };
  // se estropea el estado y se vuelve a cargar
  g.seq.reset(); g.companion.reset(); g.siege.reset();
  S.restoreRun(g, snap);
  g.seq.afterLoad(!!snap.game?.seqKnown);
  const got = { known: g.seq.knownCount(), moves: g.seqMoves.length, ilanDead: g.companion.dead, siegeDone: g.siege.done };
  return { want, got };
});
t('Guardado: secuencia, Ilan y asedio sobreviven a guardar y cargar', JSON.stringify(r7.want) === JSON.stringify(r7.got), JSON.stringify(r7.got));

t('Sin errores de JavaScript', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} prueba(s) fallida(s)` : '\nV19: todas las pruebas OK');
process.exit(fails ? 1 : 0);
