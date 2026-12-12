/* M6B-2 — La Huida ya no termina la partida: Cámara del Custodio y primer jefe (navegador).
   1. La cámara existe, está fuera de la Región 1 y es un bolsillo cerrado.
   2. Al terminar la Huida no se gana: se llega a la sala antigua (mecanismo → sala antigua).
   3. El sello no se abre sin leer el mural; después, sí (la reja sube).
   4. Al entrar en la cámara despierta el Custodio y la reja cae.
   5. Ataques telegrafiados (aviso en el suelo antes del golpe); el mazazo hace daño en su círculo y fuera no.
   6. Punto débil: por la espalda duele más que de frente; con la maza clavada queda expuesto.
   7. Fase 2 por debajo de la mitad (con la onda).
   8. Muerte del jugador: se aplica su dificultad; el Custodio vuelve a dormir entero y el panel del Agujero ofrece la escalera.
   9. Victoria: recompensa garantizada (5 piezas del Custodio) una sola vez; guardar/cargar no la duplica.
   10. Montacargas: de vuelta al Área, etapa 1, la partida sigue (no termina).
   11. Una partida guardada de antes (sin legado) carga en la etapa 0.
   12. Con escuadra: la vida del Custodio crece con cada compañero que entra.
   Capturas: docs/fase6/m6b2_custodio.png
   Uso: node tools/test-boss.mjs (servidor en :8010) */
import puppeteer from 'puppeteer-core';

let fail = 0;
const ok = (c, m, extra = '') => { console.log(`${c ? '✅' : '❌'} ${m}${extra ? ' — ' + extra : ''}`); if (!c) fail++; };
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Custodio'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.graceTime = -1; });
await new Promise((r) => setTimeout(r, 800));

// 1–4: llegada, mural, sello, despertar
const A = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world, ch = w.chamber, p = g.player, L = g.legacy, out = {};
  const step = (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) g.update(dt); };
  out.ch = !!ch; out.outR1 = !!ch && (ch.x0 >= w.r1.x1 || ch.y0 >= w.r1.y1);
  // bolsillo cerrado: desde la sala antigua sólo se llega a la cámara
  const W = w.W, gr = w.grid[ch.floor], seen = new Uint8Array(W * w.H), q = [Math.floor(ch.entry.y) * W + Math.floor(ch.entry.x)]; seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * W + x + dx; if (!seen[j] && gr[j] !== 1) { seen[j] = 1; q.push(j); } } }
  out.closed = q.every((i) => { const x = i % W, y = (i / W) | 0; return x >= ch.x0 && x < ch.x1 && y >= ch.y0 && y < ch.y1; });
  out.cells = q.length;
  // 2) la Huida termina… y la partida sigue
  g.holeOpen = true;
  g.escape.plan(); g.escape.active = true; g.escape.t = 30;
  p.floor = 1; p.x = g.escape.goal.x; p.y = g.escape.goal.y;
  step(2);
  out.state = g.state; out.done = g.escape.done; out.inside = L.inside(); out.reached = L.reached;
  out.label = w.regionLabel(p.floor, p.x, p.y);
  out.boss = !!L.boss() && L.boss().dormant;
  out.gateShut0 = ch.gateShut;
  // 3) el sello sin el mural
  p.x = ch.seal.x - 0.5; p.y = ch.seal.y;
  out.hintSeal = L.hint();
  g.interact();
  out.sealBefore = L.sealOpen;
  // el mural (panel de diálogo)
  p.x = ch.mural.x; p.y = ch.mural.y + 1.2;
  out.hintMural = L.hint();
  g.interact();
  out.talk = !document.getElementById('panelTalk').classList.contains('hidden') && document.getElementById('talkLines').textContent.includes('coloso');
  g.resume(); window.__maze.ui.showPanel(null);
  // restos del explorador
  const rm = L._remainsAt(); p.x = rm.x + 0.6; p.y = rm.y;
  g.interact(); g.resume(); window.__maze.ui.showPanel(null);
  out.remains = !!L.read.remains;
  p.x = ch.seal.x - 0.5; p.y = ch.seal.y;
  g.interact();
  out.sealAfter = L.sealOpen; out.gateShut1 = ch.gateShut;
  step(30);
  // la reja abierta deja pasar; cerrada, no
  out.gatePass = !w.circleBlocked(ch.floor, ch.gate.x, ch.gate.y, 0.4);
  // 4) entrar en la cámara
  p.x = ch.arena.x + 1; p.y = ch.center.y; p.dir = 0;
  step(2);
  const b = L.boss();
  out.awake = !b.dormant && b._brain.st === 'wake'; out.fight = L.fight; out.gateShut2 = ch.gateShut;
  out.gateBlocks = w.circleBlocked(ch.floor, ch.gate.x, ch.gate.y, 0.4);
  out.hp = b.maxHp; out.squadN = b._brain.squadN;
  step(90);
  out.st = b._brain.st;
  return out;
});
ok(A.ch && A.outR1, 'La Cámara del Custodio existe y está fuera de la Región 1');
ok(A.closed, `Es un bolsillo cerrado: desde la sala antigua sólo se llega a la cámara (${A.cells} celdas)`);
ok(A.state === 'play' && A.done && A.inside && A.reached, 'Al terminar la Huida la partida sigue: llegas a la sala antigua de los exploradores', `estado ${A.state} · ${A.label}`);
ok(A.boss && A.gateShut0, 'El Custodio duerme arrodillado y la reja está cerrada');
ok(!A.sealBefore && /mural/.test(A.hintSeal), 'El sello no se abre sin leer antes el mural', A.hintSeal);
ok(A.talk, 'El mural se lee en el panel de diálogo («El legado de los exploradores»)');
ok(A.remains, 'Los restos del explorador cuentan su historia');
ok(A.sealAfter && !A.gateShut1 && A.gatePass, 'Con el mural leído, el sello se abre y la reja sube (se puede pasar)');
ok(A.awake && A.fight && A.gateShut2 && A.gateBlocks, 'Al entrar en la cámara despierta el Custodio y la reja cae a tu espalda', `vida ${A.hp}`);
ok(A.st === 'fight', `Tras levantarse, pelea (${A.st})`);

// 5–7: ataques, punto débil, fase 2
const B = await page.evaluate(async () => {
  const g = window.__maze.game, ch = g.world.chamber, p = g.player, L = g.legacy, b = L.boss(), br = b._brain, out = {};
  const step = (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) g.update(dt); };
  p.maxHealth = 100000; p.health = 100000;
  const R = g.renderer;
  // mazazo hacia el jugador, delante del Custodio
  b.x = ch.center.x; b.y = ch.center.y; br.face = 0; br.cd = 99; br.atk = null; br.st = 'fight';
  p.x = b.x + 3.2; p.y = b.y; p.z = 0;
  br._start('slam', { body: p, me: true });
  step(10);
  g.renderer.render?.(g);
  out.tell = !!R._chView?.tells?.slam.visible;
  const h0 = p.health;
  step(40);
  out.slamHit = h0 - p.health;
  out.stuck = br.st === 'stuck' && br.exposed;
  // golpe con la maza clavada (expuesto) frente a un golpe de frente sin exponer
  const hp0 = b.hp; b.takeHit(100, b.x + 2, b.y, g.world); const dOpen = hp0 - b.hp;
  br.open = 0; br.st = 'fight'; br.face = 0;
  const hp1 = b.hp; b.takeHit(100, b.x + 2, b.y, g.world); const dFront = hp1 - b.hp;
  const hp2 = b.hp; b.takeHit(100, b.x - 2, b.y, g.world); const dBack = hp2 - b.hp;
  out.dmg = { open: Math.round(dOpen), front: Math.round(dFront), back: Math.round(dBack) };
  // fuera del círculo el mazazo no alcanza
  br.cd = 99; br.atk = null; p.x = b.x + 9; p.y = b.y;
  br._start('slam', { body: p, me: true }); br.atk.x = b.x + 3; br.atk.y = b.y;
  br.atk.t = br.atk.wind; br.atk.phase = 'strike';   // ya comprometido en (b.x+3)
  const h1 = p.health; br._attack(1 / 30); out.slamMiss = h1 - p.health;
  br.st = 'fight'; br.open = 0;
  // embestida contra una columna: aturdido
  const pil = ch.pillars[0]; br.atk = null;
  const ang = Math.atan2(pil.y - b.y, pil.x - b.x);
  br.face = ang; p.x = pil.x + Math.cos(ang) * 2; p.y = pil.y + Math.sin(ang) * 2;
  br._start('charge', { body: p, me: true }); br.atk.dir = ang; br.atk.t = br.atk.wind; br.atk.phase = 'strike';
  for (let i = 0; i < 60 && br.st !== 'stun'; i++) br._attack(1 / 30);
  out.stun = br.st === 'stun' && br.exposed;
  br.st = 'fight'; br.open = 0; br.atk = null; b.x = ch.center.x; b.y = ch.center.y;
  // fase 2
  b.hp = b.maxHp * 0.51; b.takeHit(b.maxHp * 0.05, b.x - 2, b.y, g.world);
  out.phase = br.phase; out.roar = br.st;
  step(60);
  br.quakeT = 0; br.cd = 0; br.face = Math.atan2(p.y - b.y, p.x - b.x);
  p.x = b.x + 6; p.y = b.y; p.z = 0;
  step(2);
  out.quakeStart = br.atk?.kind;
  const h2 = p.health;
  step(80);
  out.quakeHit = h2 - p.health;
  // saltando, la onda pasa por debajo
  br.atk = null; br.ring = null; br.quakeT = 0; br.cd = 0; br.st = 'fight';
  br._start('quake', { body: p, me: true }); br.atk.t = br.atk.wind; br.atk.phase = 'strike'; br._attack(1 / 30);
  const h3 = p.health; p.z = 1.0;
  for (let i = 0; i < 60; i++) br._ring(1 / 30);
  out.quakeJump = h3 - p.health; p.z = 0;
  return out;
});
ok(B.tell, 'El mazazo se anuncia: círculo rojo en el suelo mientras alza la maza');
ok(B.slamHit > 0, `El mazazo hace daño dentro de su círculo (${Math.round(B.slamHit)})`);
ok(B.slamMiss === 0, 'Fuera del círculo no alcanza');
ok(B.stuck, 'Tras el mazazo la maza queda clavada: apertura (expuesto)');
ok(B.dmg.back > B.dmg.front * 3 && B.dmg.open > B.dmg.front * 3, 'Punto débil: por la espalda y expuesto duele mucho más que de frente', JSON.stringify(B.dmg));
ok(B.stun, 'Una embestida contra una columna lo deja aturdido y expuesto');
ok(B.phase === 2 && B.roar === 'roar', 'Por debajo de la mitad pasa a la fase 2 (ruge)');
ok(B.quakeStart === 'quake' && B.quakeHit > 0, `Fase 2: onda de choque (${Math.round(B.quakeHit)} de daño a ras de suelo)`);
ok(B.quakeJump === 0, 'Saltando, la onda pasa por debajo');
await new Promise((r) => setTimeout(r, 300));
// captura: el Custodio preparando el mazazo, desde detrás del corredor
await page.evaluate(() => {
  const g = window.__maze.game, ch = g.world.chamber, p = g.player, b = g.legacy.boss(), br = b._brain;
  b.x = ch.center.x + 3; b.y = ch.center.y; br.st = 'fight'; br.open = 0; br.ring = null; br.atk = null; br.cd = 99;
  p.x = ch.center.x - 4; p.y = ch.center.y + 1; p.dir = 0; br.face = Math.PI;
  br._start('slam', { body: p, me: true }); br.atk.t = br.atk.wind * 0.8;
  p.lampOn = true; p.battery = 100;
  for (let i = 0; i < 4; i++) { br.atk.t = br.atk.wind * 0.8; g.update(1 / 60); }
  br.update = () => {};   // congelado para la captura
  g.bloodFx?.clear?.(); g.damageFlash = 0; if (g.combat) { g.combat.particles = []; g.combat.decals = []; }
  if (g.renderer.bloodMesh) g.renderer.bloodMesh.count = 0;
});
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: 'docs/fase6/m6b2_custodio.png' });

// 8: muerte del jugador y vuelta
const C = await page.evaluate(async () => {
  const g = window.__maze.game, ch = g.world.chamber, p = g.player, L = g.legacy, b = L.boss(), out = {};
  const BOSS = await import('/src/boss.js');
  BOSS.bindBoss(g, b, ch);   // cerebro nuevo (el de la captura quedó congelado)
  b._brain.st = 'fight'; b.dormant = false; L.fight = true; b.hp = b.maxHp * 0.3;
  p.maxHealth = 100; p.health = 1;
  g.die();
  out.state = g.state; out.perma = !!g.lastDeath?.permadeath;
  out.reset = b._brain.st === 'sleep' && b.dormant && b.hp === b.maxHp && !L.fight;
  out.gateOpen = !ch.gateShut;   // el sello ya estaba abierto
  g.revive();
  out.surface = p.floor === 0 && g.state === 'play';
  // el panel del Agujero ofrece la escalera de los exploradores
  const ex = g.world.exit, cl = g.world.cliff;
  const pt = cl?.panel || cl?.hole || { x: ex.x + 3, y: ex.y + 3 };
  let near = false;
  for (let dy = -4; dy <= 4 && !near; dy += 0.5) for (let dx = -4; dx <= 4 && !near; dx += 0.5) { p.x = pt.x + dx; p.y = pt.y + dy; if (g.nearSeqPanel()) near = true; }
  out.nearPanel = near;
  out.hint = L.hint();
  out.canReturn = L.canReturn();
  g.interact();
  out.back = L.inside() && p.floor === ch.floor;
  return out;
});
ok(C.state === 'dead' && !C.perma, 'Morir en la cámara aplica la muerte de la dificultad (Normal: se puede volver)');
ok(C.reset && C.gateOpen, 'El Custodio vuelve a dormir con la vida entera; la reja queda abierta (el sello ya se abrió)');
ok(C.surface, 'Despiertas en el Área');
ok(C.nearPanel && C.canReturn && /exploradores/.test(C.hint), 'El panel del Agujero ofrece la escalera de los exploradores', C.hint);
ok(C.back, 'La escalera te devuelve a la sala antigua');

// 9–10: victoria, recompensa única, guardado, montacargas
const D = await page.evaluate(async () => {
  const g = window.__maze.game, ch = g.world.chamber, p = g.player, L = g.legacy, out = {};
  const INV = await import('/src/inventory.js');
  const SV = await import('/src/save.js');
  const step = (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) g.update(dt); };
  p.maxHealth = 100000; p.health = 100000;
  p.x = ch.arena.x + 1; p.y = ch.center.y; step(2);
  const b = L.boss();
  out.rewoke = L.fight && !b.dormant;
  step(90);
  const kills0 = g.kills;
  for (let i = 0; i < 400 && !b.dead; i++) { g.combat.damageGriever(b, 400, 0.3, 1, null); p.health = p.maxHealth; step(3); }
  step(3);
  out.dead = b.dead; out.kills = g.kills - kills0; out.won = !!L.won.custodio; out.gateOpen = !ch.gateShut;
  const bags = g.items.filter((i) => !i.taken && i.type === 'lootbag' && i.src === 'guardian');
  out.bags = bags.length;
  out.insts = bags[0]?.pack.filter((e) => e.k === 'inst').map((e) => `${e.inst.def}:${e.inst.rar}`) || [];
  out.again = L.grantReward(0, 0) === null;
  // guardar y cargar: ni el Custodio revive ni la recompensa se repite
  const d = JSON.parse(JSON.stringify(SV.snapshot(g, 'test')));
  out.savedLegacy = !!d.legacy?.rewarded?.custodio && !!d.legacy?.won?.custodio;
  SV.restoreRun(g, d);
  const b2 = L.boss();
  out.loadDead = !!b2 && b2.dead && !!b2._brain;
  out.loadBags = g.items.filter((i) => !i.taken && i.type === 'lootbag' && i.src === 'guardian').length;
  out.noDup = L.grantReward(0, 0) === null;
  // recoger el arcón
  const bag = g.items.find((i) => !i.taken && i.type === 'lootbag' && i.src === 'guardian');
  const has = () => [...INV.ensureGear(p).bag, ...Object.values(INV.ensureGear(p).on).filter(Boolean)].filter((x) => /custodio/.test(x.def)).length;
  const c0 = has();
  p.x = bag.x; p.y = bag.y; step(3);
  out.picked = has() - c0;
  // montacargas
  p.x = ch.lift.x - 1; p.y = ch.lift.y;
  out.liftHint = L.hint();
  g.interact();
  out.after = { floor: p.floor, state: g.state, stage: L.stage };
  step(10);
  out.stillPlay = g.state === 'play';
  const T = await import('/src/data/territory.js');
  out.stageEffect = T.stageAt(g, 0, g.world.spawn.x + 40, g.world.spawn.y + 10);
  return out;
});
ok(D.rewoke, 'Al volver a entrar, el Custodio despierta de nuevo');
ok(D.dead && D.won && D.gateOpen, 'Victoria: el Custodio cae y la reja se abre');
ok(D.kills === 1, 'Cuenta como una sola baja', String(D.kills));
ok(D.bags === 1 && D.insts.length === 5 && D.insts.every((s) => /custodio/.test(s)), 'Recompensa garantizada: el Arcón con 5 piezas del Custodio', D.insts.join(', '));
ok(D.again, 'La recompensa no se puede volver a dar');
ok(D.savedLegacy && D.loadDead && D.loadBags === 1 && D.noDup, 'Guardar y cargar: el Custodio sigue vencido, un solo Arcón y sin duplicar la recompensa');
ok(D.picked === 5, `El Arcón se recoge al pasar por encima (+${D.picked} piezas)`);
ok(/montacargas/.test(D.liftHint) && D.after.floor === 0 && D.after.stage === 1, 'El montacargas te sube al Área: etapa 1', JSON.stringify(D.after));
ok(D.stillPlay, 'La partida sigue (no termina con la Huida ni con el jefe)');
ok(D.stageEffect.maxRar === 'epico' && !D.stageEffect.basic, 'La nueva etapa sube el botín de la zona temprana (hasta épico)', `${D.stageEffect.name} · techo ${D.stageEffect.maxRar}`);

// M7B: un aturdimiento de habilidad, una parada o una cadena de rayos ponen gr.atk a null en
// cualquier criatura; el Custodio no se interrumpe (antes, error «gr.atk.t sobre null» y el cuadro roto)
const INT = await page.evaluate(() => {
  const g = window.__maze.game, ch = g.world.chamber, p = g.player, b = g.legacy.boss(), br = b._brain;
  if (!b || !br) return { skip: true };
  p.maxHealth = 100000; p.health = 100000;
  b.dead = false; b.hp = b.maxHp; br.st = 'fight'; br.open = 0; br.atk = null; br.ring = null; br.cd = 99;
  b.x = ch.center.x; b.y = ch.center.y; p.x = b.x + 3; p.y = b.y; p.z = 0; br.face = 0;
  br._start('slam', { body: p, me: true });
  for (let i = 0; i < 5; i++) g.update(1 / 30);
  b.atk = null; b.stun = 0.5;   // lo que hace skills.js con un golpe que aturde
  let err = null;
  try { for (let i = 0; i < 50; i++) g.update(1 / 30); } catch (e) { err = e.message; }
  return { err, st: br.st };
});
ok(INT.skip || (!INT.err && INT.st === 'stuck'), 'Un aturdimiento o una parada no rompen ni cortan el mazazo del Custodio', JSON.stringify(INT));

// 11–12: partida antigua y escuadra
const E = await page.evaluate(async () => {
  const g = window.__maze.game, out = {};
  const SV = await import('/src/save.js');
  const d = JSON.parse(JSON.stringify(SV.snapshot(g, 'test')));
  delete d.legacy;
  d.grievers = d.grievers.filter((o) => !o.bossId);
  SV.restoreRun(g, d);
  out.stage = g.legacy.stage; out.won = Object.keys(g.legacy.won).length; out.gate = g.world.chamber.gateShut;
  // escuadra: la vida crece con cada compañero que entra
  const BOSS = await import('/src/boss.js');
  const b = BOSS.spawnBoss(g, g.world.chamber);
  const solo = b.maxHp;
  b._brain.wake(2);
  out.squadHp = b.maxHp / solo;
  g.grievers = g.grievers.filter((x) => x !== b);
  return out;
});
ok(E.stage === 0 && E.won === 0 && E.gate, 'Una partida de antes (sin legado) carga en la etapa 0 con la reja cerrada');
ok(Math.abs(E.squadHp - 1.9) < 0.01, `Con dos compañeros, el Custodio tiene ×${E.squadHp.toFixed(2)} de vida`);
ok(!errors.length, 'Sin errores de JavaScript', errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fail ? `\n❌ ${fail} fallos` : '\n✅ Cámara del Custodio: todo correcto');
process.exit(fail ? 1 : 0);
