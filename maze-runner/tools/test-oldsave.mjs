/* Misión 3 — compatibilidad REAL con partidas de antes de la expansión.
   Juega y guarda con el código anterior (una copia del commit previo) y
   continúa esa misma partida con el código nuevo, en el mismo origen (mismo
   localStorage, como en el móvil del jugador tras actualizar).
   Preparación (ver docs/fase3/INFORME_M3.md):
     git worktree add --detach <dir>/oldwt <commit anterior>
     mkdir <dir>/srv; ln -s <dir>/oldwt/maze-runner <dir>/srv/old; ln -s <repo>/maze-runner <dir>/srv/new
     (cd <dir>/srv && python3 -m http.server 8020 --bind 127.0.0.1)
   Uso: node tools/test-oldsave.mjs [http://localhost:8020] */
import puppeteer from 'puppeteer-core';
const BASE = process.argv[2] || 'http://localhost:8020';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 640, height: 360 });

// 1) código ANTERIOR: partida nueva, se juega un poco y se guarda
await page.goto(`${BASE}/old/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Veterana'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
const before = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, p = g.player;
  g.skipIntro(true);
  // recorre un sector (cartografía), coge objetos, gana algo
  const cells = w.cellsByRegion[0][3] || [];
  for (let k = 0; k < cells.length; k += Math.max(1, (cells.length / 40) | 0)) { const i = cells[k]; p.x = (i % w.W) + 0.5; p.y = Math.floor(i / w.W) + 0.5; g.minimap.reveal(g); }
  const c = cells[(cells.length / 2) | 0];
  p.x = (c % w.W) + 0.5; p.y = Math.floor(c / w.W) + 0.5;
  p.coins = 77; p.mats.hierro = 5; g.dayCount = 2; g.kills = 4;
  g.progress.gainXp(400, 'prueba');
  for (let i = 0; i < 30; i++) g.update(1 / 30);
  g.saveNow();
  let seen = 0; const seenXY = []; const s0 = g.minimap.seen[0];
  for (let i = 0; i < s0.length; i++) if (s0[i]) { seen++; seenXY.push(i % w.W, Math.floor(i / w.W)); }
  return { cells: seenXY, seed: w.seed, W: w.W, H: w.H, x: +p.x.toFixed(2), y: +p.y.toFixed(2), coins: p.coins, hierro: p.mats.hierro, level: p.level, day: g.dayCount, kills: g.kills, items: g.items.filter((i) => !i.taken).length, grievers: g.grievers.length, sig: g.grievers.map((x) => `${x.cid || ''}:${x.spec || x.variant}`), seen, label: w.regionLabel(0, p.x, p.y), pct: +(g.minimap.percentExplored() * 100).toFixed(2), r1: w.r1 ? [w.r1.W, w.r1.H] : null };
});
const cellsBefore = before.cells; delete before.cells;
console.log('antes  ', JSON.stringify(before));

// 2) código NUEVO, mismo origen: «Continuar»
await page.goto(`${BASE}/new/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game && window.__maze.ui, { timeout: 30000 });
await page.evaluate(() => window.__maze.ui.continueRun());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
const after = await page.evaluate((cells, bx, by) => {
  const g = window.__maze.game, w = g.world, p = g.player;
  g.skipIntro?.(true);
  for (let i = 0; i < 30; i++) g.update(1 / 30);
  let seen = 0; for (const v of g.minimap.seen[0]) if (v) seen++;
  // lo visto cae en el mismo sitio: cada celda vista de antes sigue vista en su (x, y)
  let lost = 0; const lostAt = []; for (let i = 0; i < cells.length; i += 2) if (!g.minimap.seen[0][cells[i + 1] * w.W + cells[i]]) { lost++; if (lostAt.length < 6) lostAt.push([cells[i], cells[i + 1], w.g2s03?.zoneAt?.(cells[i], cells[i + 1]) || '-', w.grid[0][cells[i + 1] * w.W + cells[i]]]); }
  const xs = g.grievers.filter((x) => x.sid).length;
  // M6B-1: las especies se añaden al final de la lista (los índices de antes no cambian)
  const nSpec = g.grievers.filter((x) => x.spec).length, firstSpec = g.grievers.findIndex((x) => x.spec);
  // ¿el sitio guardado quedó dentro de algo nuevo de la Ciudadela (una escalera, un muro, agua honda)? Entonces la carga
  // lo aparta a la casilla libre más cercana (g2/s03/world/version.js) y eso es protegerlo, no perderlo.
  let ocupado = false; const L = w.g2s03;
  if (L?.inBlock?.(bx, by)) { const prev = w.pkCtx; w.pkCtx = { who: 'player', z: 0, crouch: false }; ocupado = w.circleBlocked(0, bx, by, p.radius || 0.3) || L.waterAt(bx, by) === 2; w.pkCtx = prev; }
  const libre = (() => { const prev = w.pkCtx; w.pkCtx = { who: 'player', z: 0, crouch: false }; const r = !w.circleBlocked(0, p.x, p.y, p.radius || 0.3); w.pkCtx = prev; return r; })();
  return { ocupado, libre, nSpec, firstSpec, W: w.W, H: w.H, r2b: w.r2b ? [w.r2b.W, w.r2b.H] : null, r1: [w.r1.W, w.r1.H], x: +p.x.toFixed(2), y: +p.y.toFixed(2), coins: p.coins, hierro: p.mats.hierro, level: p.level, day: g.dayCount, kills: g.kills, items: g.items.filter((i) => !i.taken).length, grievers: g.grievers.length, sig: g.grievers.map((x) => `${x.cid || ''}:${x.spec || x.variant}`), expansion: xs, lostAt, seen, label: w.regionLabel(0, p.x, p.y), pct: +(g.minimap.percentExplored() * 100).toFixed(2), wx: !!g.wx, disc: Object.keys(g.wx?.state.disc || {}).length, lost };
}, cellsBefore, before.x, before.y);
console.log('después', JSON.stringify(after));
// 3) y se vuelve a guardar con el formato nuevo y a cargar
const again = await page.evaluate(async () => {
  const g = window.__maze.game;
  const ok = g.saveNow();
  const { loadRunData } = await import('/new/src/save.js');
  const d = loadRunData();
  return { ok, seenW: d?.seenW, wx: !!d?.wx, grievers: d?.grievers?.length };
});
console.log('re-guardado', JSON.stringify(again));

let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA ') + m); if (!c) fail++; };
// M4A: la versión anterior puede ser ya posterior a la expansión (M3, `a1e56f0`): entonces
// el mundo no crece ni aparecen criaturas nuevas; todo debe quedar idéntico.
const oldX = !!before.r1;
console.log(oldX ? '(partida de una versión con expansión: el mundo debe quedar idéntico)' : '(partida de antes de la expansión: el mundo crece)');
// EXP-01B: la Región 3 crece a la derecha del borde viejo; lo de antes (R1+R2) conserva medidas y coordenadas
const sameR1 = after.r1[0] === before.r1[0] && after.r1[1] === before.r1[1];
const grewR3 = !!after.r2b && after.r2b[0] === before.W && after.r2b[1] === before.H && after.W >= before.W && after.H >= before.H;
if (oldX) ok(sameR1 && ((after.W === before.W && after.H === before.H) || grewR3), grewR3 && after.W !== before.W
  ? `Región 1 y Región 2 idénticas (${before.W}×${before.H}); la Región 3 amplía el mundo a ${after.W}×${after.H}`
  : `mundo y Región 1 idénticos (${after.W}×${after.H}, R1 ${after.r1.join('×')})`);
else ok(after.r1[0] === before.W && after.r1[1] === before.H, `la Región 1 conserva sus medidas (${before.W}×${before.H}); el mundo crece a ${after.W}×${after.H}`);
// G2-S03: el Sector 3 de la Región 1 pasó a llamarse Ciudadela de los Olvidados; el sitio (x, y) tiene que ser el mismo
const mismoSitio = after.label === before.label || /^Sector 3 ·/.test(before.label) && /^Ciudadela de los Olvidados/.test(after.label);
const quieto = after.x === before.x && after.y === before.y, apartado = !quieto && after.ocupado && after.libre && Math.hypot(after.x - before.x, after.y - before.y) <= 3;
ok((quieto || apartado) && mismoSitio, quieto ? `el corredor reaparece en el mismo sitio (${after.label})`
  : `el sitio guardado (${before.x}, ${before.y}) es hoy ${after.ocupado ? 'parte de la Ciudadela (escalera, muro o agua)' : 'libre'}: el corredor reaparece apartado ${Math.hypot(after.x - before.x, after.y - before.y).toFixed(1)} m, en (${after.x}, ${after.y}), libre: ${after.libre} (${after.label})`);
ok(after.coins === before.coins && after.hierro === before.hierro && after.level === before.level && after.day === before.day && after.kills === before.kills, 'piezas, materiales, nivel, día y abatidos intactos');
ok(after.items === before.items, `objetos del suelo intactos (${after.items})`);
// (si la versión anterior ya tenía especies, M6B1 o posterior, vienen en la
// partida guardada y el número de criaturas no cambia)
if (oldX) {
  const addedAtEnd = after.grievers - after.nSpec === before.grievers && (after.nSpec === 0 || after.firstSpec === before.grievers);
  const sameList = after.grievers === before.grievers && after.nSpec > 0;
  // 6C: una partida que ya traía especies recibe al final la capa 2 (ids «.eN»); las de antes no cambian de índice
  const samePrefix = JSON.stringify(after.sig.slice(0, before.grievers)) === JSON.stringify(before.sig);
  const layer2 = after.grievers > before.grievers && samePrefix && after.sig.slice(before.grievers).every((k) => /\.e\d+:|\.wild\.|^r0[34]\.|^g2s03\./.test(k));   // EXP-01B: las de la Región 3 (r03.*, r04.*) también al final   // Arte 05: zorro, lince y oso (.wild.) también al final
  if (layer2) ok(after.expansion > 0, `criaturas intactas (${before.grievers} de antes en sus mismos índices; ${after.grievers - before.grievers} añadidas al final: capa 2 de la 6C, visitantes de Arte 05, Región 3 y Ciudadela)`);
  else ok(after.expansion > 0 && (addedAtEnd || sameList), sameList && !addedAtEnd
    ? `criaturas intactas (${before.grievers} → ${after.grievers}; la partida ya traía sus ${after.nSpec} especies)`
    : `criaturas intactas (${before.grievers} de antes en sus mismos índices; ${after.nSpec} especies nuevas añadidas al final desde el índice ${after.firstSpec})`);
}
else ok(after.grievers === before.grievers + after.expansion && after.expansion > 0, `Grievers de antes intactos (${before.grievers}) + ${after.expansion} nuevos al final`);
// M5B: al cargar, la vista larga puede añadir lo que se ve desde ahí (unas pocas celdas): no se pierde nada
ok(after.lost === 0 && after.seen >= before.seen && after.seen - before.seen < 400 && after.pct >= before.pct - 0.01, `el mapa cartografiado se recoloca con el ancho nuevo (${before.seen} celdas vistas → ${after.seen}, ${after.lost} perdidas${after.lost ? ' ' + JSON.stringify(after.lostAt) : ''}; ${before.pct} → ${after.pct}% del Laberinto)`);
ok(after.wx && after.disc === 0, 'las Ruinas Exteriores empiezan sin descubrir');
ok(again.ok && again.seenW === after.W && again.wx && again.grievers === after.grievers, 'se vuelve a guardar en el formato nuevo');
ok(errors.length === 0, `sin errores de página (${errors.length})${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
process.exit(fail ? 1 : 0);
