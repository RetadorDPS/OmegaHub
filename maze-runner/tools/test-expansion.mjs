/* Misión 3 — las Ruinas Exteriores dentro del juego (navegador real, juego
   completo; los movimientos del jugador son teletransportes de prueba).
   Comprueba criaturas por sector (aparcadas, despiertas, correa, tope),
   cada mecanismo de los enlaces, cofres/vetas, refugio, descubrimiento,
   guardado → carga del estado de la expansión y que la Región 1 no se toca.
   Uso: node tools/test-expansion.mjs   (servidor en :8010) */
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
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
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Ruinas'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = 1e6; g.player.maxHealth = 1e6; });
await new Promise((r) => setTimeout(r, 1000));

const R = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world, p = g.player, X = g.wx;
  const out = {};
  // pasos de juego deterministas: actualización + render (como un fotograma)
  const step = (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) { g.update ? g.update(dt) : g.tick(dt); } };
  const tick = (n) => { for (let i = 0; i < n; i++) { try { g.update(1 / 30); } catch (e) { throw new Error(String(e.stack || e)); } } };
  const at = (x, y, f = 0) => { p.floor = f; p.x = x; p.y = y; p.vx = p.vy = 0; };
  const passable = (gt) => !w.isBlocked(0, gt.x + 3, gt.y + 3);
  const wait = (n) => tick(n);

  const xs = g.grievers.filter((x) => x.sid);
  out.creatures = { total: g.grievers.length, expansion: xs.length, firstIdx: g.grievers.indexOf(xs[0]), r1: g.grievers.length - xs.length, guardians: xs.filter((x) => x.guardian).length };
  out.allParked = xs.every((x) => x.parked && x.dormant);

  // --- descubrimiento + criaturas: a la Gran Plaza de noche
  const s5 = w.sectorById.get('r02.s05');
  const free = (s) => { let best = null; for (let y = s.rect.y0; y < s.rect.y0 + s.rect.h; y += 2) for (let x = s.rect.x0; x < s.rect.x0 + s.rect.w; x += 2) { if (w.circleBlocked(s.floor, x + 0.5, y + 0.5, 0.6)) continue; const d = Math.hypot(x - s.center.x, y - s.center.y); if (!best || d < best.d) best = { x: x + 0.5, y: y + 0.5, d }; } return best; };
  const c5 = free(s5);
  g.cycleT = g.dayLen + 5; g.isNight = true;
  at(c5.x, c5.y);
  tick(40);
  out.disc5 = X.state.disc['r02.s05'] != null;
  const act5 = xs.filter((x) => x.sid === 'r02.s05' && !x.parked).length;
  out.active5 = act5; out.activeTotal = X.active;
  out.guardianAwake = xs.some((x) => x.guardian && !x.parked);
  out.levelInRuins = xs.filter((x) => !x.parked).map((x) => x.level);
  // las de lejos siguen aparcadas
  out.farParked = xs.filter((x) => x.sid === 'r02.s11').every((x) => x.parked);
  // vuelta a la Región 1: todo se aparca
  at(w.spawn.x, w.spawn.y);
  tick(40);
  out.parkedAfter = xs.every((x) => x.parked || x.dead);
  g.cycleT = 10; g.isNight = false;

  // --- palanca del Portón de la Brecha (desde la Región 1)
  const brecha = w.gates.find((x) => x.link === 'r01-r02.brecha');
  const lever = w.pois.find((q) => q.kind === 'lever' && q.gate === brecha?.gi);
  out.brecha = { exists: !!brecha, lever: !!lever, closedBlocks: brecha ? !passable(brecha) : null };
  if (lever) {
    at(lever.x, lever.y); tick(1);
    out.brecha.hint = g.wx.hint();
    g.interact(); tick(90);
    out.brecha.open = brecha.open; out.brecha.passable = passable(brecha);
  }
  // --- reja con nivel (s04 → s06)
  const locked = w.gates.find((x) => x.kind === 'locked');
  if (locked) {
    at(locked.x + 3 + (locked.horiz ? -4 * Math.sign(locked.aDir || 1) : 0), locked.y + 3 + (locked.horiz ? 0 : -4 * Math.sign(locked.aDir || 1)));
    p.level = 1; tick(10);
    out.lockedLow = { target: locked.target };
    p.level = 6; tick(60);
    out.lockedHigh = { target: locked.target, open: +locked.open.toFixed(2), passable: passable(locked) };
    p.level = 1;
  }
  // --- pasaje secreto
  const sec = w.gates.find((x) => x.kind === 'secret');
  const crack = w.pois.find((q) => q.kind === 'crack' && q.gate === sec?.gi);
  if (sec && crack) {
    out.secretBefore = { hidden: sec.hidden, blocks: !passable(sec) };
    at(crack.x, crack.y); tick(1); g.interact(); tick(120);
    out.secretAfter = { hidden: sec.hidden, passable: passable(sec), saved: !!X.state.secrets[sec.link] };
  }
  // --- sentido único (s05 → s08)
  const ow = w.gates.find((x) => x.kind === 'oneway');
  if (ow) {
    const cx = ow.x + 3, cy = ow.y + 3, off = 4;
    const pa = ow.horiz ? [cx + off * ow.aDir, cy] : [cx, cy + off * ow.aDir];
    const pb = ow.horiz ? [cx - off * ow.aDir, cy] : [cx, cy - off * ow.aDir];
    const from = ow.fromSide === 'a' ? pa : pb, back = ow.fromSide === 'a' ? pb : pa;
    at(back[0], back[1]); tick(60);
    out.onewayBack = +ow.open.toFixed(2);
    at(from[0], from[1]); tick(60);
    out.onewayFrom = +ow.open.toFixed(2);
  }
  // --- puertas selladas: nunca se abren
  out.sealed = w.gates.filter((x) => x.kind === 'sealed').map((x) => ({ open: x.open, blocks: !passable(x) }));
  // EXP-01B: con la Región 3, la Puerta de Hierro deja de estar sellada (puerta con palanca hacia las Murallas)
  out.hierroR3 = !!w.links?.find((r) => r.hierro && r.b === 'r03.s04');
  // --- cofre y veta
  const chest = w.pois.find((q) => q.kind === 'chest');
  const before = { ...p.mats }, coins0 = p.coins || 0;
  at(chest.x + 1.2, chest.y); tick(1); g.interact(); tick(2);
  out.chest = { opened: !!X.state.chests[chest.id], gotMats: Object.keys(p.mats).some((k) => (p.mats[k] || 0) > (before[k] || 0)), coins: (p.coins || 0) - coins0 };
  g.interact(); out.chestTwice = (p.coins || 0) - coins0 === out.chest.coins;
  const mat = w.pois.find((q) => q.kind === 'mat');
  at(mat.x + 1.2, mat.y); tick(1); const m0 = p.mats[mat.mat] || 0; g.interact();
  out.mat = { got: (p.mats[mat.mat] || 0) - m0, taken: X.isMatTaken(mat) };
  g.dayCount += 3; out.mat.regrown = !X.isMatTaken(mat); g.dayCount -= 3;
  // --- refugio: cura y las criaturas no entran
  const ref = w.pois.find((q) => q.kind === 'refuge');
  if (ref) { at(ref.x, ref.y); p.health = 50; p.maxHealth = 100; tick(60); out.refugeHeal = +(p.health - 50).toFixed(1); p.maxHealth = 1e6; p.health = 1e6; }

  // --- región 1: los sistemas de siempre no tocan las criaturas nuevas
  const xsAwake0 = xs.filter((x) => !x.parked).length;
  g.wakeGrieversForNight(); g.retireGrievers(); g.maybeDayRogue?.();
  out.r1SystemsIgnore = xs.filter((x) => !x.parked).length === xsAwake0 && xs.every((x) => x.parked ? x.dormant : true);

  // --- mapa: se dibuja sin errores (pequeño y grande)
  try { g.minimap.draw(g, {}); g.minimap.draw(g, { full: true, labels: true }); out.mapOk = true; } catch (e) { out.mapOk = String(e); }
  out.pct = +(g.minimap.percentExplored() * 100).toFixed(2);

  // --- guardar y volver a cargar
  const { snapshot } = await import('/src/save.js');
  const snap = snapshot(g, 'test');
  out.snap = { hasWx: !!snap.wx, seenW: snap.seenW, gates: Object.keys(snap.wx?.gates || {}).length, chests: Object.keys(snap.wx?.chests || {}).length };
  window.__snap = JSON.parse(JSON.stringify(snap));
  return out;
});
console.log(JSON.stringify(R, null, 1));

// recarga real: nueva partida desde la instantánea (misma ruta que «Continuar»)
const L = await page.evaluate(async () => {
  const g = window.__maze.game;
  const snap = window.__snap;
  const { restoreRun } = await import('/src/save.js');
  // mundo nuevo con la misma semilla, como al continuar
  g.newGame ? null : null;
  const W = await import('/src/world.js');
  const { Expansion } = await import('/src/expansion.js');
  const fresh = { ...g };
  void fresh;
  // reconstrucción mínima: mundo + criaturas como en una partida nueva, luego restoreRun
  g.world = new W.World(snap.seed);
  g.grievers = []; g.items = [];
  g.spawnEntities();
  g.wx = new Expansion(g); g.wx.spawnCreatures();
  const nX = g.grievers.filter((x) => x.sid).length;
  const { Minimap } = await import('/src/minimap.js');
  g.minimap = new Minimap(document.getElementById('minimap'), g.world);
  restoreRun(g, snap);
  const gates = g.world.gates;
  return {
    grievers: g.grievers.length, expansionAfter: g.grievers.filter((x) => x.sid).length, nX,
    gatesOpen: gates.filter((x) => x.target).map((x) => x.link),
    chests: Object.keys(g.wx.state.chests).length, secrets: Object.keys(g.wx.state.secrets).length,
    seenSame: (() => { let a = 0; for (const v of g.minimap.seen[0]) if (v) a++; return a; })(),
    savedById: Object.keys(snap.wx?.gates || {}).every((k) => gates.some((x) => x.id === k)),
    // cooperativo: un portón movido por otro corredor llega por su id estable
    remote: (() => {
      const t = gates.find((x) => x.kind === 'door' && !x.target);
      if (!t) return 'sin portón cerrado';
      g.wx.remoteGate(t.id, 1);
      const a = t.target === 1 && g.wx.state.gates[t.id] === 1;
      g.wx.remoteGate('no-existe', 1);   // un id desconocido se ignora
      g.wx.remoteGate(t.id, 0);
      return a && t.target === 0;
    })(),
  };
});
console.log(JSON.stringify(L, null, 1));

let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA ') + m); if (!c) fail++; };
ok(R.creatures.expansion > 30 && R.creatures.firstIdx === R.creatures.r1, `criaturas de la expansión al final de la lista (${R.creatures.expansion}, desde el índice ${R.creatures.firstIdx}; ${R.creatures.r1} de la Región 1 en su sitio; ${R.creatures.guardians} guardián)`);
ok(R.allParked, 'al empezar todas están aparcadas (no piensan)');
ok(R.disc5, 'entrar en La Gran Plaza la descubre');
ok(R.active5 > 0 && R.guardianAwake, `de noche en la Plaza despiertan las suyas (${R.active5}, guardián incluido; ${R.activeTotal} activas en total)`);
ok(R.farParked, 'las de sectores lejanos siguen aparcadas');
ok(R.parkedAfter, 'al volver a la Región 1 se aparcan todas');
ok(R.brecha.exists && R.brecha.lever && R.brecha.closedBlocks && R.brecha.passable, `palanca: el Portón de la Brecha cierra el paso y se abre (${JSON.stringify(R.brecha)})`);
ok(R.lockedLow?.target === 0 && R.lockedHigh?.target === 1 && R.lockedHigh?.passable, `reja con nivel: cerrada a nivel 1, abierta con el nivel pedido (${JSON.stringify(R.lockedHigh)})`);
ok(R.secretBefore?.hidden && R.secretBefore?.blocks && !R.secretAfter?.hidden && R.secretAfter?.passable && R.secretAfter?.saved, 'pasaje secreto: oculto y cerrado hasta examinar la grieta; luego abierto y guardado');
ok(R.onewayBack < 0.05 && R.onewayFrom > 0.5, `sentido único: cerrado desde atrás (${R.onewayBack}), se abre desde su lado (${R.onewayFrom})`);
ok(R.sealed.length >= (R.hierroR3 ? 1 : 2) && R.sealed.every((x) => x.open === 0 && x.blocks), `puertas selladas (misiones futuras): ${R.sealed.length}, cerradas${R.hierroR3 ? ' (la de Hierro ya abre a la Región 3)' : ''}`);
ok(R.chest.opened && R.chest.gotMats && R.chest.coins > 0 && R.chestTwice, `cofre: botín una sola vez (+${R.chest.coins} piezas y materiales)`);
ok(R.mat.got > 0 && R.mat.taken && R.mat.regrown, 'veta: se arranca, desaparece y vuelve a crecer a los 3 días');
ok(R.refugeHeal > 0, `refugio: recupera vida (+${R.refugeHeal} en 2 s)`);
ok(R.r1SystemsIgnore, 'despertar nocturno, retirada y Griever de día de la Región 1 no tocan las criaturas nuevas');
ok(R.mapOk === true, 'el mapa (pequeño y grande) se dibuja con la capa de la expansión');
ok(R.snap.hasWx && R.snap.seenW > 0, `la partida guarda el estado de la expansión (${R.snap.gates} portones, ${R.snap.chests} cofres) y el ancho del mapa visto`);
ok(L.grievers === R.creatures.total && L.expansionAfter === R.creatures.expansion, `al cargar no se duplican criaturas (${L.grievers})`);
ok(L.gatesOpen.includes('r01-r02.brecha') && L.chests === R.snap.chests && L.secrets >= 1, `al cargar vuelven portones abiertos (${L.gatesOpen.join(', ')}), cofres y secretos`);
ok(L.savedById, 'los portones se guardan por el id estable de su enlace (no por su posición en la lista)');
ok(L.remote === true, `cooperativo: un portón movido por otro corredor se aplica por id (${L.remote})`);
ok(errors.length === 0, `sin errores de página (${errors.length})${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
process.exit(fail ? 1 : 0);
