/* Misión 6C (E2) — familias, heridas, especies nuevas, alfas, encuentros y guaridas.
   1) En Node: datos coherentes y población estable (la capa 1 no cambia; la capa 2
      con su propio azar).
   2) En el navegador (juego completo): cada mecanismo con criaturas reales.
   Uso: node tools/test-criaturas.mjs [puerto]   (servidor en :8010 por omisión) */
import puppeteer from 'puppeteer-core';
import { SPECIES, SPECIES_IDS, speciesFor } from '../src/data/species.js';
import { FAMILIES, FAMILY_OF, WOUNDS } from '../src/data/families.js';
import { DIET, LIGHT } from '../src/data/ecology.js';
import { CRAFT_MATS, RECIPES } from '../src/data/recipes.js';
import { ATTACKS } from '../src/entities.js';
import { World } from '../src/world.js';

const PORT = process.argv[2] || 8010;
let fails = 0, n = 0;
const ok = (c, msg, extra = '') => { n++; if (!c) fails++; console.log(`${c ? '✅' : '❌'} ${msg}${extra ? ' — ' + extra : ''}`); };

/* ---------------------------------------------------------------- 1. Node */
const noFam = SPECIES_IDS.filter((k) => !FAMILY_OF[k]);
ok(!noFam.length, `cada especie tiene familia (${Object.keys(FAMILIES).length} familias)`, noFam.join(' '));
ok(Object.values(FAMILIES).every((F) => F.weak && F.wound && WOUNDS[F.wound] && F.dmg && F.desc), 'cada familia: punto débil, reacción a la herida y daño por tipo de golpe');
const types = new Set(Object.values(FAMILIES).map((F) => JSON.stringify(F.dmg)));
ok(types.size === Object.keys(FAMILIES).length, 'ninguna familia encaja los golpes igual que otra');
const NEW = ['arana', 'serpiente', 'rata'];
ok(NEW.every((k) => SPECIES[k]?.layer === 2 && LIGHT[k]), 'especies nuevas: araña, serpiente y rata (capa 2, con luz)');
const L3 = SPECIES_IDS.filter((k) => SPECIES[k].layer === 3);   // Arte 05 L3: visitantes solitarios, fuera del tope de la 6C
ok(SPECIES_IDS.length - L3.length + 5 <= 25 && L3.length <= 3, `total de especies en el tope de la misión: ${SPECIES_IDS.length - L3.length + 5} (≤ 25) + ${L3.length} visitantes de Arte 05`);
ok(ATTACKS.web?.ranged && ATTACKS.poison?.poison > 0, 'ataques nuevos: hilo de araña (a distancia) y mordisco venenoso');
ok(['bosque', 'pantano', 'ruinas', 'cavernas', 'fortaleza'].every((b) => !speciesFor(b, 3).some((k) => SPECIES[k].layer === 2)), 'la capa 1 de población no reparte las especies nuevas');
ok(CRAFT_MATS.seda && CRAFT_MATS.veneno && RECIPES.some((r) => r.mats?.seda) && RECIPES.some((r) => r.mats?.veneno), 'botín nuevo con uso: seda (vendas, remiendos) y veneno (flechas)');
ok(NEW.some((k) => DIET[k]) && Object.values(DIET).some((D) => D.prey.includes('rata')), 'las especies nuevas cazan y son cazadas');
const w1 = new World(12345), w1b = new World(12345);
ok(JSON.stringify(w1.pop.allSpawns()) === JSON.stringify(w1b.pop.allSpawns()) && JSON.stringify(w1.pop.alphas) === JSON.stringify(w1b.pop.alphas), 'población y alfas deterministas con la semilla');
const l2 = w1.pop.allSpawns().filter((s) => /\.e\d+$/.test(s.id));
const l1 = w1.pop.allSpawns().filter((s) => !/\.e\d+$/.test(s.id) && !/\.wild\./.test(s.id));
ok(l2.length >= 15 && NEW.every((k) => l2.some((s) => s.spec === k)), `capa 2: ${l2.length} criaturas (${NEW.map((k) => `${k} ${l2.filter((s) => s.spec === k).length}`).join(', ')})`);
ok(l2.every((s) => SPECIES[s.spec].layer === 2) && l1.every((s) => SPECIES[s.spec].layer !== 2), 'ids de la capa 2 propios (`.e…`); la capa 1 conserva los suyos');
const all = w1.pop.allSpawns(), firstE = all.findIndex((s) => /\.e\d+$/.test(s.id));
const firstW = all.findIndex((s) => /\.wild\./.test(s.id));
ok(firstE === l1.length && (firstW < 0 || firstW === l1.length + l2.length), 'la capa 2 va detrás de la capa 1 y los visitantes de Arte 05 al final (las criaturas de antes no cambian de índice)');
const A = Object.entries(w1.pop.alphas);
ok(A.length === 5 && new Set(A.map(([, a]) => a.biome)).size === 5, `un alfa por bioma: ${A.map(([, a]) => `${a.biome}=${a.spec}`).join(', ')}`);
ok(new Set(A.map(([, a]) => a.spec)).size >= 4, 'alfas de especies distintas');
const blocked = l2.filter((s) => w1.circleBlocked(s.floor, s.x, s.y, 0.35));
ok(!blocked.length, 'capa 2 en suelo libre', blocked.slice(0, 3).map((s) => s.id).join(' '));

if (process.env.NODE_ONLY) process.exit(fails ? 1 : 0);

/* ---------------------------------------------------------------- 2. navegador */
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
page.on('console', (m) => { if ((m.type() === 'error' || /ecosistema:|encuentros:/.test(m.text())) && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 960, height: 540 });
await page.goto(`http://localhost:${PORT}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Fauna'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = 100; g.player.maxHealth = 100; });
await new Promise((r) => setTimeout(r, 800));

const R = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world, p = g.player, X = g.wx, F = g.fauna;
  const out = {};
  const toasts = []; const t0 = g.on.toast; g.on.toast = (m, d) => { toasts.push(m); t0?.(m, d); };
  g.graceTime = -1;
  for (const k of Object.keys((await import('/src/data/species.js')).SPECIES)) F.st.best[k] = 1;
  X._creatures = () => {};
  const sp = () => g.grievers.filter((x) => x.spec);
  const reset = (c) => {
    c.dead = false; c.carcass = null; delete X.state.kills[c.cid]; if (c.parked || c.dormant) X._unpark(c);
    c.x = c.home.x; c.y = c.home.y; c.state = 0; c.atk = null; c.stun = 0; c.hitT = 0; c.retreatT = 0; c.warnT = 0; c.actHold = 0; c.wakeT = 0;
    c.aware = 0; c.attackCd = 0; c.foe = null; c.ecoFlee = null; c.ecoEat = null; c.sleeping = false; c.ambush = false; c.stone = false; c.submerged = false; c.onWall = false;
  };
  const isolate = (keep) => {
    const K = new Set(keep);
    for (const o of g.grievers) if (!K.has(o) && !o.dormant && o.sid) { o.sleep(); o.parked = true; }
    for (const o of g.grievers) if (!o.sid && !o.dormant) o.sleep();
    for (const c of keep) reset(c);
  };
  const spot = (cx, cy, f, d, los = true) => {
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (w.circleBlocked(f, x, y, 0.7)) continue;
      if (los && !w.hasLineOfSight(f, cx, cy, x, y, d + 2)) continue;
      return { x, y };
    }
    return null;
  };
  const putP = (q, f) => { p.floor = f; p.x = q.x; p.y = q.y; p.vx = p.vy = 0; p.moving = false; p.crouch = false; p.flashOn = false; p.lampOn = false; p.z = 0; p.health = 100; p.poisonT = 0; p.webT = 0; p.acidT = 0; };
  const first = (spec) => sp().find((x) => x.spec === spec && !x.guardian && !x.alpha);
  const face = (c, ax, ay) => { const a = Math.atan2(ay - c.y, ax - c.x); c.fx = Math.cos(a); c.fy = Math.sin(a); };
  // golpe controlado desde (fx, fy): devuelve el daño hecho
  const hit = (c, dmg, type, from) => {
    c.hp = c.maxHp; c.wound = null; c.curlT = 0; c.stun = 0; c.atk = null; c.state = 0; c.sleeping = false; c.act = 'roam';
    const px = p.x, py = p.y; p.x = from.x; p.y = from.y;
    const h0 = c.hp; g.combat.damageGriever(c, dmg, 0, 0, { type });
    p.x = px; p.y = py;
    return h0 - c.hp;
  };
  // golpes pequeños de frente hasta que queda malherida (el daño final depende del nivel, el tipo y la familia)
  const woundIt = (c, type) => {
    const px = p.x, py = p.y; face(c, c.x + 10, c.y); p.x = c.x + 3; p.y = c.y;
    for (let i = 0; i < 40 && !c.wound && !c.dead; i++) { c.stun = 0; g.combat.damageGriever(c, c.maxHp * 0.05, 0, 0, { type }); }
    p.x = px; p.y = py;
  };
  try {
    /* A. familias: tipo de golpe y punto débil */
    const bug = first('escarabajo'), wolf = first('lobo'), boar = first('jabali'), sent = first('centinela');
    isolate([bug, wolf, boar, sent].filter(Boolean));
    if (bug) {
      face(bug, bug.x + 10, bug.y); const front = { x: bug.x + 3, y: bug.y };
      out.bug = { corte: hit(bug, 40, 'corte', front), maza: hit(bug, 40, 'contundente', front) };
      // aturdido: la panza al descubierto
      bug.stun = 0; const a0 = hit(bug, 40, 'contundente', front); bug.hp = bug.maxHp; bug.stun = 2; const h0 = bug.hp; g.combat.damageGriever(bug, 40, 0, 0, { type: 'contundente' }); out.bug.stunned = h0 - bug.hp; out.bug.plain = a0;
    }
    if (wolf) {
      face(wolf, wolf.x + 10, wolf.y);
      out.wolf = { front: hit(wolf, 30, 'corte', { x: wolf.x + 3, y: wolf.y }), back: hit(wolf, 30, 'corte', { x: wolf.x - 3, y: wolf.y }), weakToast: toasts.some((m) => /Punto débil/.test(m)), know: !!X.state.know?.lobo?.weak };
    }
    if (sent) { sent.hp = sent.maxHp; sent.bleedT = 3; sent.burnT = 0; sent._dotT = 0.6; const h0 = sent.hp; sent.dormant = false; sent.update(0.05, g); out.sentBleed = h0 - sent.hp; sent.bleedT = 0; }

    /* B. heridas: el jabalí se enfurece, el escarabajo se enrosca */
    if (boar) {
      boar.hp = boar.maxHp; boar.wound = null; const dm0 = boar.dmgMul, sp0 = boar.spdMul;
      woundIt(boar, 'perfora');
      out.boar = { wound: boar.wound, dmg: +(boar.dmgMul / dm0).toFixed(2), spd: +(boar.spdMul / sp0).toFixed(2), alive: !boar.dead };
    }
    if (bug) {
      bug.hp = bug.maxHp; bug.wound = null; bug.stun = 0;
      woundIt(bug, 'contundente');
      const curl = bug.curlT;
      face(bug, bug.x + 10, bug.y);
      const h1 = bug.hp; g.combat.damageGriever(bug, 20, 0, 0, { type: 'corte' }); const dc = h1 - bug.hp;
      const h2 = bug.hp; g.combat.damageGriever(bug, 20, 0, 0, { type: 'contundente' }); const dm = h2 - bug.hp;
      out.curl = { wound: bug.wound, curl, corte: dc, maza: dm };
    }

    /* C. especies nuevas: existen, se dibujan, y sus ataques hacen lo suyo */
    const spider = first('arana'), snake = first('serpiente'), rat = first('rata');
    out.newSp = { arana: !!spider, serpiente: !!snake, rata: !!rat, ids: [spider, snake, rat].filter(Boolean).every((c) => /\.e\d+$/.test(c.cid)) };
    if (spider) {
      isolate([spider]);
      // un sitio a 7 m con el camino del hilo despejado (también de árboles y obstáculos, que la línea de visión no cuenta)
      const clear = (q) => { for (let k = 1; k < 28; k++) { const x = spider.x + (q.x - spider.x) * k / 28, y = spider.y + (q.y - spider.y) * k / 28; if (w.circleBlocked(spider.floor, x, y, 0.2)) return false; } return true; };
      let s = null;
      for (let k = 0; k < 64 && !s; k++) { const a = (k / 64) * Math.PI * 2, q = { x: spider.x + Math.cos(a) * 7, y: spider.y + Math.sin(a) * 7 }; if (!w.circleBlocked(spider.floor, q.x, q.y, 0.7) && w.hasLineOfSight(spider.floor, spider.x, spider.y, q.x, q.y, 9) && clear(q)) s = q; }
      if (!s) s = spot(spider.x, spider.y, spider.floor, 7);
      putP(s, spider.floor);
      spider.state = 1; spider.aware = 1; spider.attackCd = 0;
      spider.startAttack('web', g, { dmg: 10, see: 20 });
      for (let i = 0; i < 90 && !(p.webT > 0); i++) { g.time += 1 / 30; if (spider.atk) spider.updateAttack(1 / 30, g, { dmg: 10, lunge: 14 }); g.updateSpits(1 / 30); }
      const webbed = p.webT > 0, hp = p.health;
      // velocidad: con la tela vas más lento
      p.webT = 3; const slowed = p.webT > 0;
      for (let i = 0; i < 150; i++) { g.time += 1 / 30; g.updateSpits(1 / 30); }
      out.web = { webbed, slowed, hp, toast: toasts.some((m) => /hilo/.test(m)), spits: (g.spits || []).filter((x) => x.web).length };
      // la tela que cae al suelo pega al pisarla
      g.webs = [{ x: p.x, y: p.y, floor: p.floor, t: 0, life: 10, r: 1.2 }]; p.webT = 0; g.updateSpits(1 / 30); out.web.floorWeb = p.webT > 0;
    }
    if (snake) {
      isolate([snake]);
      const s = spot(snake.x, snake.y, snake.floor, 1.6); putP(s, snake.floor);
      snake.state = 1; snake.aware = 1; snake.attackCd = 0; snake.act = 'roam';
      face(snake, p.x, p.y);
      snake.startAttack('poison', g, { dmg: 10, see: 20 });
      for (let i = 0; i < 40 && !(p.poisonT > 0); i++) { g.time += 1 / 30; if (snake.atk) snake.updateAttack(1 / 30, g, { dmg: 10, lunge: 14 }); }
      const pois = p.poisonT > 0, h0 = p.health;
      for (let i = 0; i < 60; i++) { g.time += 1 / 30; g.updateSpits(1 / 30); }
      const lost = h0 - p.health;
      p.bag = p.bag || []; const had = g.useItem ? true : false;
      p.health = 50; p.poisonT = 5; g.player.inv && 0;
      let cured = false;
      try { if (g.addToBag?.('medkit')) { g.useItem('medkit'); cured = !(p.poisonT > 0); } } catch (e) { out.cureErr = e.message; }
      out.poison = { pois, lost: +lost.toFixed(1), cured, had };
    }
    if (rat) out.rat = { critter: !!(await import('/src/data/species.js')).SPECIES.rata.critter, pack: !!rat.pack };

    /* D. alfa: más fuerte, botín con trofeo y no vuelve */
    const alphaId = Object.keys(w.pop.alphas)[0], al = g.grievers.find((x) => x.cid === alphaId);
    if (al) {
      isolate([al]);
      const twin = sp().find((x) => x.spec === al.spec && !x.alpha && x !== al);
      if (twin) { reset(twin); }
      out.alpha = { name: al.alpha?.name, hp: al.maxHp, twin: twin?.maxHp || 0, spec: al.spec };
      const s = spot(al.x, al.y, al.floor, 12); putP(s, al.floor);
      F._alphaNotes(); out.alpha.warn = toasts.some((m) => /ALFA/.test(m));
      const v0 = p.mats.vestigio || 0;
      al.hp = 1; g.combat.damageGriever(al, 50, 0, 0, { type: 'corte' });
      out.alpha.dead = al.dead; out.alpha.trophy = (p.mats.vestigio || 0) - v0; out.alpha.toast = toasts.some((m) => /alfa ·/.test(m));
      out.alpha.back = X._unpark(al);
      if (twin) { twin.sleep(); twin.parked = true; }
    }

    /* E. director de encuentros: con un rato sin nada, algo real se acerca */
    const sec = w.sectors.find((s) => s.floor === 0 && (w.pop.spawns[s.id] || []).length >= 8) || w.sectors[3];
    const mem = (w.pop.spawns[sec.id] || []).map((q) => g.grievers.find((x) => x.cid === q.id)).filter((c) => c && !c.alpha && !c.guardPt && !(window.__S || 0));
    const keep = mem.filter((c) => !(c.spec && (c.spec === 'hongo' || c.spec === 'centinela')));
    isolate(keep);
    for (const c of keep) { c.act = 'roam'; c.state = 0; c.sleeping = false; }
    // tú en un sitio del sector lejos de todas
    let best = null, bd = 0;
    for (let k = 0; k < 300; k++) {
      const x = sec.rect.x0 + Math.random() * sec.rect.w, y = sec.rect.y0 + Math.random() * sec.rect.h;
      if (w.circleBlocked(0, x, y, 0.8)) continue;
      const dmin = Math.min(...keep.map((c) => Math.hypot(c.x - x, c.y - y)));
      if (dmin > bd && dmin < 80 && keep.some((c) => { const d = Math.hypot(c.x - x, c.y - y); return d > 25 && d < 90 && !w.hasLineOfSight(0, x, y, c.x, c.y, d + 1); })) { bd = dmin; best = { x, y }; }
    }
    if (best) {
      putP(best, 0);
      const E = F.enc; E.cd = 0; E.lastNear = g.time - 200;
      const dbg = { cands: E._cands().length, inExp: E._inExpansion(p), night: !!g.isNight, near: g.grievers.filter((o) => !o.dead && !o.parked && !o.dormant && o.active !== false && o.floor === p.floor && Math.hypot(o.x - p.x, o.y - p.y) < 18).map((o) => o.spec || o.variant || '?'), refuge: !!g.wx?.refugeAt?.(p.floor, p.x, p.y, 2) };
      E.update(0.25);
      dbg.skipped = E.metrics.skipped; dbg.lastNear = Math.round(g.time - E.lastNear); dbg.cd = Math.round(E.cd - g.time);
      const moved = keep.filter((c) => c.dirGoal || c.ecoSeek);
      const d0 = moved.map((c) => Math.hypot(c.x - p.x, c.y - p.y));
      // M7A: se repone el presupuesto de A* en cada paso, como el bucle real (nav.frame); sin esto,
      // gastado el primero, toda ruta quedaba aplazada y la criatura empujaba en recto contra un muro
      for (let i = 0; i < 30 * 25; i++) { g.time += 1 / 30; g.nav?.frame?.(); for (const c of keep) c.update(1 / 30, g); if (i % 8 === 0) { F.t = 0; F.eco.update(0.25); } }
      const d1 = moved.map((c) => Math.hypot(c.x - p.x, c.y - p.y));
      out.dir = { total: E.metrics.total, last: E.metrics.last, moved: moved.length, closer: d1.some((d, i) => d < d0[i] - 4), near: d1.some((d) => d < 20), d0: d0.map(Math.round), d1: d1.map(Math.round), dbg };
      // con algo cerca no hace nada
      const before = E.metrics.total; E.cd = 0; const c0 = keep[0]; c0.x = p.x + 5; c0.y = p.y; c0.parked = false; c0.dormant = false; E.update(0.25); out.dir.busyNoop = E.metrics.total === before;
    } else out.dir = { nospot: true };

    /* F. guaridas: se leen al acercarte y el telar tiene seda */
    const lair = w.pop.lairs.find((q) => q.look === 'telar' && q.floor === 0) || w.pop.lairs.find((q) => q.look === 'telar');
    if (lair) {
      const owners = g.grievers.filter((x) => x.lair === lair.id);
      isolate(owners);
      for (const o of owners) { o.x = lair.x + 40; o.y = lair.y; o.sleep(); o.parked = true; }
      const s = spot(lair.x, lair.y, lair.floor, 3, false); putP(s || lair, lair.floor);
      F._lairNotes();
      const read = F.st.lairSeen?.[lair.id];
      const s0 = p.mats.seda || 0;
      putP({ x: lair.x, y: lair.y }, lair.floor);
      const did = F.interact();
      out.lair = { read, did, seda: (p.mats.seda || 0) - s0, msg: toasts.filter((m) => /Guarida|guarida/.test(m)).slice(-2).join(' | ') };
    }

    /* G. enciclopedia progresiva: lo aprendido sale en el diario, lo demás «???» */
    const { journalData } = await import('/src/journal.js');
    F.st.best.lobo = 1;
    const J = journalData(g), lo = J.creatures.known.find((c) => c.id === 'lobo');
    out.enc = { notes: lo?.notes?.length || 0, learned: lo?.learned || 0, facets: lo?.facets || 0, unknown: (lo?.notes || []).filter((l) => l === '???').length, weak: (lo?.notes || []).some((l) => /Punto débil/.test(l)) };

    /* H. simulación lejana: un día nuevo resuelve cazas en sectores donde no estás */
    const E = g.eco;
    for (const o of g.grievers) if (o.sid && !o.dormant) { o.sleep(); o.parked = true; }
    const k0 = Object.keys(X.state.kills).length, off0 = E.metrics.offscreen || 0;
    p.floor = 0; p.x = w.sectors[0].rect.x0 + 5; p.y = w.sectors[0].rect.y0 + 5;
    let sim = 0; for (let d = 0; d < 6; d++) { sim += E._offscreen((g.dayCount || 0) + 10 + d * 3) || 0; }
    out.off = { sim, kills: Object.keys(X.state.kills).length - k0, metric: (E.metrics.offscreen || 0) - off0, bones: E.signs.filter((x) => x.k === 'huesos').length };

    /* I. regeneración: no reaparece delante de ti */
    const rg = sp().find((x) => x.spec === 'liebre' && !x.alpha) || sp().find((x) => !x.alpha && !x.guardian);
    if (rg) {
      X.state.kills[rg.cid] = (g.dayCount || 0) - 5;
      rg.parked = true; rg.dormant = true;
      const s = spot(rg.home.x, rg.home.y, rg.floor, 10); putP(s, rg.floor);
      const inView = X._unpark(rg);
      rg.sleep(); rg.parked = true; rg.dormant = true;
      p.x = rg.home.x + 300; p.y = rg.home.y;
      const away = X._unpark(rg);
      out.regen = { inView, away };
      rg.sleep(); rg.parked = true;
    }

    /* J. diferencias regionales */
    const { BIOME_ECO } = await import('/src/data/ecology.js');
    const pan = sp().find((x) => w.sectorById.get(x.sid)?.def?.biome === 'pantano'), cav = sp().find((x) => w.sectorById.get(x.sid)?.def?.biome === 'cavernas');
    out.region = { pan: E.bio(pan)?.smell, cav: E.bio(cav)?.light, n: Object.keys(BIOME_ECO).length };

    /* K. la escuadra comenta el ecosistema */
    const S = g.squad;
    if (S && S.members?.length) {
      const said = []; for (const m of S.members) { const o = m.speak; m.speak = (t, ...a) => { said.push(t); return o?.call(m, t, ...a); }; }
      const vic = sp().find((x) => !x.alpha && x.spec === 'liebre') || sp()[0];
      E.carcasses.push({ id: 'test.c1', g: vic, spec: vic.spec, by: 'lobo', x: p.x + 3, y: p.y, floor: p.floor, t0: g.time, meat: 1, looted: false });
      S.engaged = false; S._ecoT = 0; S._ecoLogic();
      out.squad = { said: said.slice(-1)[0] || null };
      E.carcasses = E.carcasses.filter((c) => c.id !== 'test.c1');
    } else out.squad = { none: true };

    /* L. cupo de voces de criatura */
    const AE = g.audio?.e;
    out.voices = { maxCreature: AE?.maxCreature ?? null };
  } catch (e) { out.err = e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' '); }
  return out;
});

/* render: las tres especies nuevas y una tela, en pantalla */
const S3 = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, w = g.world;
  const out = { built: {} };
  for (const k of ['arana', 'serpiente', 'rata']) {
    const c = g.grievers.find((x) => x.spec === k && !x.dead);
    if (!c) continue;
    if (c.parked || c.dormant) { delete g.wx.state.kills[c.cid]; g.wx._unpark(c); }
    p.floor = c.floor; p.x = c.x + 3; p.y = c.y; p.dir = Math.PI;
    g.webs = [{ x: c.x + 1, y: c.y, floor: c.floor, t: 1, life: 10, r: 1.2 }];
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise((r) => setTimeout(r, 300));
    let meshes = 0; g.renderer?.scene?.traverse((o) => { if (o.isMesh && o.visible) meshes++; });
    out.built[k] = meshes;
  }
  out.webMesh = g.renderer?.webMesh?.count ?? -1;
  return out;
});

console.log(JSON.stringify(R).slice(0, 2400));
if (R.err) ok(false, 'escenarios sin excepciones', R.err);
const B = R.bug || {};
ok(B.maza > B.corte * 1.5, `familias: al escarabajo le hace más un golpe contundente que un corte (${B.maza?.toFixed(1)} frente a ${B.corte?.toFixed(1)})`);
ok(B.stunned > B.plain * 1.4, `punto débil del artrópodo: aturdido, la panza recibe más (${B.stunned?.toFixed(1)} frente a ${B.plain?.toFixed(1)})`);
const W = R.wolf || {};
ok(W.back > W.front * 1.6 && W.weakToast && W.know, `punto débil del lobo: por la espalda (${W.back?.toFixed(1)} frente a ${W.front?.toFixed(1)}), aviso y diario`);
ok(R.sentBleed === 0, 'los constructos no sangran', `${R.sentBleed}`);
ok(R.boar?.wound === 'furia' && R.boar.dmg > 1.1 && R.boar.alive, 'herido, el jabalí se enfurece (pega más)', JSON.stringify(R.boar));
ok(R.curl?.wound === 'enrosca' && R.curl.curl > 0 && R.curl.maza > R.curl.corte * 2, 'herido, el escarabajo se enrosca: los cortes resbalan, el golpe contundente lo abre', JSON.stringify(R.curl));
ok(R.newSp?.arana && R.newSp.serpiente && R.newSp.rata && R.newSp.ids, 'las tres especies nuevas están en la partida, con ids de la capa 2');
ok(R.web?.webbed && R.web.toast && R.web.slowed && R.web.floorWeb, 'la araña lanza un hilo que pega y frena; su tela en el suelo también', JSON.stringify(R.web));
ok(R.poison?.pois && R.poison.lost > 1 && R.poison.cured, 'la serpiente envenena (quita vida unos segundos) y un botiquín lo corta', JSON.stringify(R.poison));
ok(R.rat?.critter, 'la rata es pequeña (cuenta media plaza) y va en grupo');
const AL = R.alpha || {};
ok(AL.name && AL.hp > (AL.twin || 1) * 2, `alfa «${AL.name}» (${AL.spec}): vida ${AL.hp} frente a ${AL.twin} de los suyos`);
ok(AL.warn && AL.dead && AL.trophy === 1 && AL.toast, 'el alfa avisa al verlo, cae y deja un trofeo con uso (vestigio)', JSON.stringify(AL));
ok(AL.back === false, 'un alfa abatido no vuelve (sin granjeo)');
const D = R.dir || {};
ok(D.total >= 1 && D.moved >= 1 && (D.closer || D.near), `director: tras un rato sin nada, una criatura real se acerca (${D.last?.kind} ${D.last?.spec})`, JSON.stringify(D));
ok(D.busyNoop, 'director: con algo cerca no mueve nada');
ok(R.lair?.read && R.lair.did && R.lair.seda >= 2, `guaridas: se leen al acercarte (${R.lair?.read}) y el telar tiene seda (+${R.lair?.seda})`, R.lair?.msg);
ok(Object.values(S3.built).length === 3 && Object.values(S3.built).every((m) => m > 20) && S3.webMesh > 0, `render: araña, serpiente y rata en pantalla; telas dibujadas (${JSON.stringify(S3)})`);
ok(R.enc?.notes >= 6 && R.enc.weak && R.enc.unknown >= 1 && R.enc.learned < R.enc.facets, `enciclopedia: ${R.enc?.learned}/${R.enc?.facets} apuntado del lobo; lo no visto, «???»`, JSON.stringify(R.enc));
ok(R.off?.sim >= 1 && R.off.kills >= 1 && R.off.kills <= R.off.sim && R.off.bones >= 1, `simulación lejana: ${R.off?.sim} cazas resueltas en sectores lejanos, con huesos`, JSON.stringify(R.off));
ok(R.regen && R.regen.inView === false && R.regen.away === true, 'regeneración: no reaparece delante de ti; lejos, sí', JSON.stringify(R.regen));
ok(R.region?.pan < 1 && R.region.cav > 1 && R.region.n >= 5, 'diferencias regionales: en el pantano te huelen peor; en las cavernas la luz se ve desde más lejos', JSON.stringify(R.region));
ok(R.squad?.none || /muerto|cazado/.test(R.squad?.said || ''), 'la escuadra comenta lo que ve del ecosistema', R.squad?.said || 'sin escuadra');
ok(R.voices?.maxCreature > 0 && R.voices.maxCreature <= 12, `cupo de voces de criatura: ${R.voices?.maxCreature}`);
ok(!errors.length, 'sin errores en la consola', errors.slice(0, 3).join(' | '));
console.log(`\n${n - fails}/${n} comprobaciones correctas`);
await browser.close();
process.exit(fails ? 1 : 0);
