/* M6B-2 §42 — Prueba de experiencia completa (navegador, juego real, simulación acelerada).

   Qué es (y qué no es):
   · Es el juego completo (mismo mundo, mismas criaturas, mismo botín, mismo ciclo de
     día y noche) avanzado con game.update(1/20) en bucle y SIN dibujar, para que una
     expedición de 40 minutos de juego quepa en unos minutos de prueba.
   · Quien juega es un «explorador automático»: va de un sitio con contenido al más
     cercano siguiendo la navegación del juego, se desvía a por las bolsas y objetos que
     ve, abre cofres, restos, alijos y guaridas con la acción normal, pelea con lo que se
     le echa encima (ataque normal, de cara al enemigo), se cura con lo que lleva y se
     pone la pieza de más valor de cada ranura.
   · No es una persona: no salta obstáculos de parkour (camina a través de esa capa, como
     el arnés de test-expedition), no se esconde ni elige. Si la vida baja de 12, el arnés
     la repone y lo cuenta como «rescate». Todo eso sale en el informe.

   Dos expediciones:
     solo     — 40 min de juego, empieza en el Área, sin compañía.
     escuadra — 25 min de juego con tres compañeros reclutados en el Área.

   Mide (§42): tiempo sin contenido (huecos), encuentros, especies, recompensas, recursos,
   utilidad de los callejones (guaridas y alijos), diferencias entre regiones, la noche,
   la evolución del equipo y la de los compañeros.
   Resultado completo en _tmp/experiencia_<modo>.json.
   Uso: node tools/test-experiencia.mjs [solo|escuadra|ambas] (servidor en :8010) */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const which = process.argv[2] || 'ambas';
let fail = 0;
const ok = (c, m, extra = '') => { console.log(`${c ? '✅' : '❌'} ${m}${extra ? ' — ' + extra : ''}`); if (!c) fail++; };
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function expedition(mode, minutes) {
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
  await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Explorador'); await page.click('#btnStart');
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
  await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); });
  await new Promise((r) => setTimeout(r, 500));

  await page.evaluate(async (mode) => {
    const g = window.__maze.game, p = g.player, w = g.world, inp = g.input;
    const INV = await import('/src/inventory.js');
    const GC = await import('/src/gearcalc.js');
    const { stageAt } = await import('/src/data/territory.js');
    const { SPECIES } = await import('/src/data/species.js');
    const prey = (x) => (SPECIES[x.spec]?.day?.beh || []).includes('presa');
    const G = INV.ensureGear(p);
    // el bucle del juego se para (la prueba lo avanza a mano y sin dibujar)
    g._frame = function () { requestAnimationFrame(() => g._frame()); };
    const DT = 1 / 20, SPEED = 4.5, ENGAGE = 2.6, SEE = 14;
    const S = {
      mode, t: 0, rescues: 0, deaths: 0, walkJumps: 0, unreachable: 0,
      encounters: 0, species: {}, kills: 0, killsBySpec: {}, opened: {}, tried: {}, discoveries: 0,
      bagsPicked: 0, itemsPicked: {}, gearGained: 0, gearByRar: {}, matsStart: 0, coinsStart: 0,
      gaps: [], regions: {}, night: { t: 0, enc: 0, kills: 0, hurt: 0 }, day: { t: 0, enc: 0, kills: 0, hurt: 0 },
      alleys: { lairs: 0, stashes: 0, lairGear: 0, stashGot: 0, guardsKilled: 0 },
      timeline: [], hurt: 0, crew: null, events: {},
    };
    const matsSum = () => Object.values(p.mats || {}).reduce((a, b) => a + (b | 0), 0);
    S.matsStart = matsSum(); S.coinsStart = p.coins | 0;
    // compañía
    if (mode === 'escuadra' && g.crew) {
      for (const c of g.crew.candidates().slice(0, 3)) g.crew.recruit(c.id);
      S.crewStart = g.crew.list.map((c) => ({ name: c.name, role: c.role, lvl: c.lvl }));
    }
    // registro de contenido: cualquier cosa que «pasa» reinicia el reloj del hueco
    let lastContent = 0;
    const content = (why) => { const gap = S.t - lastContent; if (gap > 0.5) S.gaps.push({ at: Math.round(lastContent), len: Math.round(gap), why, where: regLbl() }); lastContent = S.t; };
    const regLbl = () => { try { return w.regionLabel(p.floor, p.x, p.y).split(' · ')[0]; } catch { return '?'; } };
    const reg = () => { const k = regLbl(); return S.regions[k] || (S.regions[k] = { t: 0, enc: 0, kills: 0, opened: 0, picked: 0, species: {} }); };
    const phase = () => (g.isNight ? S.night : S.day);
    g.events.on('*', (d, type) => {
      S.events[type] = (S.events[type] || 0) + 1;
      if (type === 'world.discovery' || type === 'zone.enter') { S.discoveries++; content(type); }
      else if (type === 'player.hurt') { S.hurt++; phase().hurt++; }
    });
    // bajas: se cuenta en onKill (el evento combat.kill del audio no dice qué criatura era)
    const onKill0 = g.onKill.bind(g);
    g.onKill = (gr, ...rest) => {
      if (gr && !gr._botCounted) {
        gr._botCounted = true; S.kills++; phase().kills++; reg().kills++;
        const k = gr.spec || gr.variant || 'griever'; S.killsBySpec[k] = (S.killsBySpec[k] || 0) + 1;
        content('baja');
      }
      return onKill0(gr, ...rest);
    };
    // recogidas: se cuentan en pickup (el evento del audio no dice qué era)
    const pickup0 = g.pickup.bind(g);
    g.pickup = (it, ...rest) => {
      const was = it.taken, r = pickup0(it, ...rest);
      if (!was && it.taken) { const k = it.type || '?'; S.itemsPicked[k] = (S.itemsPicked[k] || 0) + 1; reg().picked++; content('recogida'); }
      return r;
    };
    // una muerte rompería la medida (vuelta al Área, pérdida de la mochila): el arnés
    // la evita, repone la vida y la cuenta («muertes evitadas»)
    g.die = () => { S.deaths++; p.health = p.maxHealth * 0.7; };
    // experiencia: de dónde sale (motivo, o la función que la da)
    S.xpBy = {};
    if (g.progress) {
      const gx0 = g.progress.gainXp.bind(g.progress);
      g.progress.gainXp = (n, why, ...rest) => {
        let k = why ? String(why).replace(/[0-9]+/g, '#').slice(0, 30) : '';
        if (!k) { const ln = (new Error().stack || '').split('\n')[2] || ''; const m = ln.match(/at (?:\S+\.)?(\w+) .*\/src\/(\w+)\.js/); k = m ? `${m[2]}.${m[1]}` : '?'; }
        S.xpBy[k] = (S.xpBy[k] || 0) + (n | 0);
        return gx0(n, why, ...rest);
      };
    }
    const seen = new Set();
    // sitios con contenido de la superficie (los mismos sistemas que test-walk6b2)
    const spots = [];
    for (const q of w.pois || []) if (q.floor === 0) spots.push({ q, sys: g.wx, kind: q.kind });
    for (const q of g.fauna?.pop?.lairs || []) if (q.floor === 0) spots.push({ q, sys: g.fauna, kind: 'guarida' });
    for (const q of g.fauna?.pop?.stashes || []) if (q.floor === 0) spots.push({ q, sys: g.fauna, kind: 'alijo' });
    for (const q of g.disc?.layer?.pois || []) if (q.floor === 0) spots.push({ q, sys: g.disc, kind: q.kind });
    for (const q of g.explore?.remains || []) if (!q.edda && (q.floor ?? 0) === 0) spots.push({ q: { ...q, floor: 0 }, sys: g.explore, kind: 'caído' });
    S.spotsTotal = spots.length;
    const left = spots.filter((s) => w.regionAt(0, s.q.x, s.q.y) !== 0), later = [];
    // estado del camino
    let path = null, pi = 0, goal = null, best = Infinity, stuck = 0, fightT = 0, fleeT = 0, atkCd = 0, healCd = 0, equipCd = 0, snapT = 0;
    const pk = w.pk, pkBlocked = pk && pk.blocked;
    if (pk) pk.blocked = function (f, x, y, r, c) { return c && c.who === 'player' ? false : pkBlocked.call(this, f, x, y, r, c); };
    const go = (x, y, what) => {
      const pa = g.nav.find(p.floor, p.x, p.y, x, y, { force: true });
      if (!pa || !pa.length) return false;
      path = pa; pi = 0; best = Infinity; stuck = 0; goal = what; return true;
    };
    const nextGoal = () => {
      // 1) lo que se ve cerca: bolsas y objetos del suelo
      const it = (g.items || []).filter((o) => !o.taken && o.floor === p.floor && Math.hypot(o.x - p.x, o.y - p.y) < 12 && !o._botSkip)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      // (cada objeto se visita una vez: si no cabe en los bolsillos, se deja)
      if (it) { it._botSkip = true; if (go(it.x, it.y, { item: it })) return; }
      // 2) al principio, lo del Área (chozas: armas y mochila), como pide el primer objetivo
      if (!S._areaDone) {
        const a = (g.items || []).filter((o) => !o.taken && o.floor === 0 && !o._botSkip && w.regionAt(0, o.x, o.y) === 0)
          .sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y))[0];
        if (a) { a._botSkip = true; if (go(a.x, a.y, { item: a })) return; }
        else { S._areaDone = true; S.areaLeftAt = Math.round(S.t); }
      }
      // 3) el sitio con contenido más cercano. Lo que ahora no tiene camino (de noche
      // se cierran las puertas de la Región 1; un portón espera su palanca) se
      // vuelve a intentar más tarde: antes se descartaba para siempre y, tras una
      // noche encerrado, el arnés se quedaba parado el resto de la partida
      for (let i = later.length - 1; i >= 0; i--) if (later[i].retryAt <= S.t) left.push(later.splice(i, 1)[0]);
      while (left.length) {
        left.sort((a, b) => Math.hypot(a.q.x - p.x, a.q.y - p.y) - Math.hypot(b.q.x - p.x, b.q.y - p.y));
        const s = left.shift();
        if (go(s.q.x, s.q.y, { spot: s })) return;
        if (!s.failed) { s.failed = true; S.unreachable++; }
        s.retryAt = S.t + 20; later.push(s);
      }
      goal = null; path = null;
    };
    const arrive = () => {
      const s = goal?.spot; if (!s) return;
      S.tried[s.kind] = (S.tried[s.kind] || 0) + 1;
      const had = new Set([...G.bag.map((i) => i.uid), ...Object.values(G.on).filter(Boolean).map((i) => i.uid)]);
      const flares0 = p.flares | 0, mats0 = matsSum();
      const bags0 = new Set((g.items || []).filter((o) => o.type === 'lootbag').map((o) => o));
      let used = false; try { used = s.sys.interact(); } catch (e) { S.err = (S.err || []).concat(`${s.kind}: ${e.message}`).slice(-5); }
      if (used) {
        S.opened[s.kind] = (S.opened[s.kind] || 0) + 1; reg().opened++; content('contenedor');
        // EXP-01 (arreglo de la prueba): al abrir un muro secreto, lo que guarda (alijo,
        // cámara) deja de ser inalcanzable: se entra ya, como haría una persona, en vez
        // de esperar al siguiente reintento y volver más tarde dando un rodeo
        if (s.kind === 'secret' && s.q.secret) for (let i = later.length - 1; i >= 0; i--) if (later[i].q.secret === s.q.secret) left.push(later.splice(i, 1)[0]);
        // lo de las guaridas y las bajas cae al suelo en una bolsa: se cuenta lo que hay dentro
        const dropped = (g.items || []).filter((o) => o.type === 'lootbag' && !bags0.has(o) && Math.hypot(o.x - p.x, o.y - p.y) < 6)
          .reduce((n, o) => n + (o.pack || []).filter((e) => e.k === 'inst').length, 0);
        const got = [...G.bag].filter((i) => !had.has(i.uid)).length + dropped;
        if (s.kind === 'guarida') { S.alleys.lairs++; S.alleys.lairGear += got; }
        if (s.kind === 'alijo') { S.alleys.stashes++; S.alleys.stashGot += got + ((p.flares | 0) - flares0) + (matsSum() - mats0); }
      }
    };
    const foes = () => (g.grievers || []).filter((x) => !x.dead && x.floor === p.floor && !x.parked);
    const step = () => {
      S.t += DT; phase().t += DT; reg().t += DT;
      // encuentros: una criatura despierta a menos de 14 m (una vez cada una)
      const F = foes();
      let near = null, nd = Infinity;
      for (const x of F) {
        const d = Math.hypot(x.x - p.x, x.y - p.y);
        if (d < SEE && !x.dormant && !seen.has(x)) {
          seen.add(x); S.encounters++; phase().enc++; reg().enc++;
          const k = x.spec || x.variant || 'griever'; S.species[k] = (S.species[k] || 0) + 1; reg().species[k] = 1;
          content('encuentro');
        }
        // se pelea con lo que ataca; las estatuas y las presas se dejan (como haría una persona)
        if (d < ENGAGE && !x.dormant && x.active !== false && !x.stone && !x.bossId && !prey(x) && d < nd) { near = x; nd = d; }
      }
      // pelea de cara; si dura demasiado, sigue su camino un rato
      fleeT = Math.max(0, fleeT - DT); atkCd -= DT;
      if (near && fleeT <= 0) {
        fightT += DT;
        p.dir = Math.atan2(near.y - p.y, near.x - p.x);
        if (atkCd <= 0) { inp.press.attack = true; atkCd = 0.32; }
        if (fightT > 15) { fightT = 0; fleeT = 6; }
      } else {
        fightT = 0;
        if (!path || pi >= path.length) { arrive(); nextGoal(); }
        if (path && pi < path.length) {
          const q = path[pi], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
          // EXP-01 (arreglo de la prueba): el punto de paso de la navegación es el ancla
          // de la casilla lógica y a veces cae dentro de un tronco o una columna de la
          // capa de biomas (las criaturas lo rodean con su evasión; este explorador va en
          // línea recta). Una persona lo rodea: cerca de él, se da por alcanzado
          if (d < 2.5 && pi < path.length - 1 && w.circleBlocked(p.floor, q.x, q.y, 0.34)) { pi++; best = Infinity; return; }
          if (d < best - 0.05) { best = d; stuck = 0; } else if (++stuck > 40) {
            stuck = 0; S.walkJumps++;
            // si ni poniéndolo en el punto avanza (una puerta cerrada que la ruta forzada
            // atraviesa), se deja ese destino y se va al siguiente, como haría una persona
            if ((q._jumps = (q._jumps || 0) + 1) > 2) { S.abandoned = (S.abandoned || 0) + 1; path = null; goal = null; }
            else { p.x = q.x; p.y = q.y; }
          }
          if (d < 0.4) { pi++; best = Infinity; } else { const s = Math.min(d, SPEED * DT); p.x += (dx / d) * s; p.y += (dy / d) * s; p.dir = Math.atan2(dy, dx); }
        }
      }
      // supervivencia
      healCd -= DT;
      if (p.health < p.maxHealth * 0.35 && healCd <= 0) {
        healCd = 2;
        const has = (t) => (p.inv || []).some((s) => s.type === t && s.n > 0);
        if (has('medkit')) g.useItem('medkit'); else if (has('food')) g.useItem('food');
      }
      // el explorador automático no esquiva ni bloquea: por debajo del 30 % (y sin
      // botiquín que tomar) el arnés le repone la vida y lo cuenta como rescate
      if (p.health < p.maxHealth * 0.3 && healCd < 1.5) { p.health = p.maxHealth * 0.7; S.rescues++; }
      // equipo: la pieza de más valor en cada ranura
      equipCd -= DT;
      if (equipCd <= 0) {
        equipCd = 5;
        for (const inst of [...G.bag]) {
          const sl = INV.slotOf(inst.def); if (!sl) continue;
          const cur = G.on[sl];
          if (!cur || INV.instValue(inst) > INV.instValue(cur) || (cur.dur <= 0 && inst.dur > 0)) { try { INV.equipFromBag(g, inst.uid); } catch { /* */ } }
        }
        const hasKit = (p.inv || []).some((s) => s.type === 'kit_afilar' && s.n > 0);
        if (hasKit && G.on.blade && G.on.blade.dur < (G.on.blade.durMax || 100) * 0.3) g.useItem('kit_afilar');
      }
      try { g.update(DT); } catch (e) { S.err = (S.err || []).concat('update: ' + e.message).slice(-5); }
      if (g.state !== 'play') { S.deaths++; S.states = S.states || {}; S.states[g.state] = (S.states[g.state] || 0) + 1; g.state = 'play'; g.input.enabled = true; p.health = p.maxHealth; }
      // rastro fino (para explicar los huecos largos)
      S._trT = (S._trT || 0) - DT;
      if (S._trT <= 0) { S._trT = 20; (S.trace || (S.trace = [])).push([Math.round(S.t), +p.x.toFixed(1), +p.y.toFixed(1), goal?.spot ? goal.spot.kind : goal?.item ? 'objeto' : '-', path ? `${pi}/${path.length}` : '-', near ? (near.spec || near.variant) : '', Math.round(p.health), S.walkJumps]); }
      // foto cada 2 minutos
      snapT -= DT;
      if (snapT <= 0) {
        snapT = 120;
        let ws = null; try { ws = GC.weaponStats(p, 'blade'); } catch { /* */ }
        let ar = null; try { ar = GC.armorReduction(p); } catch { /* */ }
        S.timeline.push({ t: Math.round(S.t), lugar: regLbl(), etapa: stageAt(g, p.floor, p.x, p.y).stage, noche: !!g.isNight, nivel: p.level || 1,
          arma: G.on.blade ? `${G.on.blade.def}/${G.on.blade.rar}` : 'puños', dmg: ws ? +ws.dmg.toFixed(2) : null, armadura: ar != null ? +(+ar).toFixed(3) : null,
          piezas: Object.values(G.on).filter(Boolean).length, bajas: S.kills, abiertos: Object.values(S.opened).reduce((a, b) => a + b, 0),
          mats: matsSum() - S.matsStart, crew: g.crew ? g.crew.list.map((c) => `${c.name}:${c.state}:n${c.lvl}:${c.kills}b`).join(' ') : '' });
      }
    };
    const gearSeen = new Set([...G.bag, ...Object.values(G.on).filter(Boolean)].map((i) => i.uid));
    window.__exp = {
      S,
      run(seconds) {
        const end = S.t + seconds;
        while (S.t < end) step();
        for (const i of [...G.bag, ...Object.values(G.on).filter(Boolean)]) if (!gearSeen.has(i.uid)) { gearSeen.add(i.uid); S.gearGained++; S.gearByRar[i.rar] = (S.gearByRar[i.rar] || 0) + 1; }
        return { t: Math.round(S.t), lugar: regLbl(), enc: S.encounters, kills: S.kills, opened: Object.values(S.opened).reduce((a, b) => a + b, 0), left: left.length };
      },
      finish() {
        content('fin');
        if (pk) pk.blocked = pkBlocked;
        S.mats = matsSum() - S.matsStart; S.coins = (p.coins | 0) - S.coinsStart; S.level = p.level || 1;
        S.matsBy = { ...p.mats };
        S.bagsPicked = S.itemsPicked.lootbag || 0;
        S.spotsLeft = left.length + later.length;
        S.popDead = g.fauna?.pop?.dead || w.pop?.dead || null;
        if (g.crew) S.crew = g.crew.list.map((c) => ({ name: c.name, role: c.role, state: c.state, lvl: c.lvl, xp: c.xp, kills: c.kills, chests: c.chests, bag: c.bag.length, gear: Object.values(c.gear || {}).filter(Boolean).map((i) => `${i.def}/${i.rar}`) }));
        S.equipped = Object.fromEntries(Object.entries(G.on).filter(([, v]) => v).map(([k, v]) => [k, `${v.def}/${v.rar}`]));
        return S;
      },
    };
  }, mode);

  const total = minutes * 60, chunk = 60;
  const t0 = Date.now();
  for (let t = 0; t < total; t += chunk) {
    const r = await page.evaluate((c) => window.__exp.run(c), chunk);
    if (r.t % 300 < chunk) console.log(`   [${mode}] ${Math.round(r.t / 60)} min · ${r.lugar} · encuentros ${r.enc} · bajas ${r.kills} · abiertos ${r.opened} · quedan ${r.left} sitios · ${Math.round((Date.now() - t0) / 1000)} s reales`);
  }
  const S = await page.evaluate(() => window.__exp.finish());
  S.realSeconds = Math.round((Date.now() - t0) / 1000);
  S.jsErrors = errors.slice(0, 5);
  fs.mkdirSync('_tmp', { recursive: true });
  fs.writeFileSync(`_tmp/experiencia_${mode}.json`, JSON.stringify(S, null, 1));
  await page.close();
  return S;
}

function report(S) {
  const gaps = S.gaps.map((x) => x.len).sort((a, b) => a - b);
  const q = (k) => gaps.length ? gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * k))] : 0;
  const long = S.gaps.filter((x) => x.len >= 60);
  const opened = Object.values(S.opened).reduce((a, b) => a + b, 0);
  console.log(`\n── Expedición «${S.mode}»: ${Math.round(S.t / 60)} min de juego en ${S.realSeconds} s reales`);
  console.log(`   huecos sin contenido: mediana ${q(0.5)} s · p90 ${q(0.9)} s · máximo ${gaps[gaps.length - 1] || 0} s · ${long.length} de un minuto o más${long.length ? ` (${long.slice(0, 4).map((x) => `${x.len} s en ${x.where}`).join(', ')})` : ''}`);
  console.log(`   encuentros ${S.encounters} (${(S.encounters / (S.t / 60)).toFixed(1)}/min) · especies/tipos ${Object.keys(S.species).length}: ${Object.entries(S.species).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`   bajas ${S.kills} (${Object.entries(S.killsBySpec).map(([k, v]) => `${k} ${v}`).join(', ')}) · heridas recibidas ${S.hurt} · rescates del arnés ${S.rescues} · muertes evitadas por el arnés ${S.deaths}${S.states ? ' ' + JSON.stringify(S.states) : ''} · golpes dados ${S.events['combat.swing'] || 0}`);
  console.log(`   abiertos ${opened}: ${JSON.stringify(S.opened)} · intentados ${JSON.stringify(S.tried)} · inalcanzables ${S.unreachable} · abandonados por una puerta cerrada ${S.abandoned || 0} · saltos del arnés ${S.walkJumps} · sin visitar ${S.spotsLeft}/${S.spotsTotal}`);
  console.log(`   salida del Área tras registrar las chozas: ${S.areaLeftAt ?? '—'} s`);
  console.log(`   recompensas: ${S.gearGained} piezas de equipo ${JSON.stringify(S.gearByRar)} · ${S.bagsPicked} bolsas · objetos ${JSON.stringify(S.itemsPicked)} · nivel ${S.level}`);
  console.log(`   experiencia por origen: ${Object.entries(S.xpBy || {}).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  console.log(`   recursos: +${S.mats} materiales · monedas ${S.coins >= 0 ? '+' : ''}${S.coins}`);
  console.log(`   callejones: ${S.alleys.lairs} guaridas (${S.alleys.lairGear} piezas) · ${S.alleys.stashes} alijos (${S.alleys.stashGot} cosas)${S.popDead ? ` · en el mundo: ${S.popDead.filled}/${S.popDead.total} callejones con algo` : ''}`);
  console.log(`   día: ${Math.round(S.day.t / 60)} min, ${S.day.enc} encuentros, ${S.day.kills} bajas, ${S.day.hurt} heridas · noche: ${Math.round(S.night.t / 60)} min, ${S.night.enc} encuentros, ${S.night.kills} bajas, ${S.night.hurt} heridas`);
  for (const [k, R] of Object.entries(S.regions).sort((a, b) => b[1].t - a[1].t).slice(0, 8)) console.log(`   · ${k}: ${Math.round(R.t / 60)} min · ${R.enc} encuentros (${(R.enc / Math.max(1, R.t / 60)).toFixed(1)}/min) · ${R.kills} bajas · ${R.opened} abiertos · ${R.picked} recogidas · ${Object.keys(R.species).length} tipos`);
  console.log('   equipo en el tiempo:');
  for (const x of S.timeline.filter((_, i) => i % 2 === 0)) console.log(`     ${String(Math.round(x.t / 60)).padStart(2)} min ${x.noche ? '🌙' : '☀'} ${x.etapa.padEnd(9)} nv${x.nivel} ${x.arma} (daño ×${x.dmg}) · armadura ${x.armadura} · ${x.piezas} piezas${x.crew ? ' · ' + x.crew : ''}`);
  if (S.mode === 'escuadra' && S.crew) console.log(`   compañeros al final: ${S.crew.map((c) => `${c.name} (${c.role}) ${c.state} nv${c.lvl} ${c.kills} bajas ${c.chests} cofres, bolsa ${c.bag}`).join(' · ')}`);
  console.log(`   equipado al final: ${JSON.stringify(S.equipped)}`);
  if (S.err) console.log(`   ⚠ errores capturados: ${S.err.join(' | ')}`);
}

const runs = [];
if (which === 'solo' || which === 'ambas') runs.push(await expedition('solo', 40));
if (which === 'escuadra' || which === 'ambas') runs.push(await expedition('escuadra', 25));
for (const S of runs) report(S);
for (const S of runs) {
  const gaps = S.gaps.map((x) => x.len);
  ok(!S.jsErrors.length && !S.err, `[${S.mode}] sin errores de JavaScript`, [...S.jsErrors, ...(S.err || [])].slice(0, 3).join(' | '));
  // umbral: un encuentro cada 80 s de media como mínimo (en las pasadas medidas sale 0,8–1,4 por minuto)
  ok(S.encounters / (S.t / 60) >= 0.75, `[${S.mode}] encuentros frecuentes: ${(S.encounters / (S.t / 60)).toFixed(2)} por minuto (mínimo 0,75)`);
  ok(Object.keys(S.species).length >= 6, `[${S.mode}] variedad: ${Object.keys(S.species).length} especies o tipos de criatura`);
  ok(Math.max(0, ...gaps) <= 150, `[${S.mode}] ningún tramo de más de 2,5 min sin nada (máximo ${Math.max(0, ...gaps)} s)`);
  ok(S.gearGained >= 3 && Object.values(S.opened).reduce((a, b) => a + b, 0) >= 5, `[${S.mode}] hay recompensas (${S.gearGained} piezas, ${Object.values(S.opened).reduce((a, b) => a + b, 0)} contenedores)`);
  if (S.mode === 'escuadra') ok(S.crew.some((c) => c.kills > 0 || c.lvl > 1 || c.chests > 0), `[${S.mode}] los compañeros hacen algo (bajas, niveles o cofres)`, S.crew.map((c) => `${c.name} ${c.kills}b n${c.lvl}`).join(' · '));
}
console.log(fail ? `\n❌ ${fail} fallos` : '\n✅ Experiencia completa: medida');
await browser.close();
process.exit(fail ? 1 : 0);
