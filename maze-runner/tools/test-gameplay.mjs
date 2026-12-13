/* Prueba de humo en navegador real + mecánicas de juego.
   Requiere: npm install puppeteer-core (ya instalado en esta carpeta)
             un servidor estático en :8010 (python3 -m http.server 8010)
   Uso: node tools/test-gameplay.mjs  */
import puppeteer from 'puppeteer-core';

const URL = 'http://localhost:8010/index.html';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
// las fuentes de Google no son accesibles desde el sandbox de pruebas: se cortan (el juego tiene alternativa serif local)
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 900, height: 420, deviceScaleFactor: 1 });

// En este sandbox de pruebas el proxy de salida bloquea Supabase: son fallos de red
// esperados que storage.js ya absorbe con timeout + alternativa local, no errores de JS.
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });

// v13: la portada pinta el Área en 3D sin parar y Chrome (GL por software) nunca
// declara la red «en reposo»: se espera a «load» y a la recarga única del service worker.
await page.goto(URL, { waitUntil: 'load' });
await page.waitForNavigation({ waitUntil: 'load', timeout: 4000 }).catch(() => {});
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 20000 });
await wait(300);
t('La página carga sin errores', errors.length === 0, errors[0] || '');

await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Prueba');
await page.click('#btnStart');
// 6C: 15 s (antes 6): el arranque espera hasta 2 s la semilla diaria del servidor y, con la
// regresión completa en marcha (4 núcleos, GL por software), 6 s se quedaban cortos alguna vez
await page.waitForFunction(() => window.__maze && window.__maze.game.state === 'play', { timeout: 15000 });
t('La partida arranca (state=play)', true);
const introOn = await page.evaluate(() => !!window.__maze.game.intro);
t('La partida empieza con la subida en la Caja', introOn);
await page.evaluate(() => window.__maze.game.skipIntro(true));
await wait(200);
t('Saltar la intro deja jugar', await page.evaluate(() => !window.__maze.game.intro));

const info = await page.evaluate(() => {
  const g = window.__maze.game;
  return {
    seed: g.seed, grievers: g.grievers.length, items: g.items.length,
    doors: g.world.doors.length, hatches: g.world.hatches.filter((h) => !h.x2).length, hatchesX: g.world.hatches.filter((h) => h.x2).length, // M3: las de la expansión aparte
    health: g.player.health, battery: g.player.battery,
  };
});
t('Mundo generado con entidades', info.grievers > 10 && info.items > 20 && info.doors === 12 && info.hatches === 3, JSON.stringify(info));

// FPS. Calentamiento hasta que el ritmo se asienta: 2 s seguidos sin ningún
// fotograma de más de 350 ms, con un tope de 15 s. El primer segundo o dos tras la intro
// compilan los sombreadores de lo que aparece (tirón conocido, también en M5B;
// INFORME_M6A §3), y con el calentamiento fijo de 1,5 s a veces caía dentro
// de la medida (la compilación en paralelo de WebGL da DOS tirones seguidos:
// al crear los programas y al usarlos por primera vez, ~2 s después).
// El tirón no se esconde: se informa del peor fotograma.
const warm = await page.evaluate(() => new Promise((res) => {
  const t0 = performance.now(); let last = t0, calm = t0, worst = 0;
  const tick = () => {
    const now = performance.now(), d = now - last; last = now; worst = Math.max(worst, d);
    if (d >= 350) calm = now;
    if (now - calm >= 2000 || now - t0 > 15000) res({ ms: Math.round(now - t0), worst: Math.round(worst) }); else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}));
const fps = await page.evaluate(() => new Promise((res) => {
  let n = 0; const t0 = performance.now();
  const tick = () => { n++; if (performance.now() - t0 < 1500) requestAnimationFrame(tick); else res(n / ((performance.now() - t0) / 1000)); };
  requestAnimationFrame(tick);
}));
// nota: motor V3 = WebGL real (three.js). En este sandbox sólo hay rasterizado
// por software (SwiftShader, sin GPU) — el umbral aquí es "no está congelado",
// no una medida de rendimiento real; eso se valida en hardware de verdad.
t('Renderiza sin congelarse', fps > 5, `${fps.toFixed(1)} fps (software, sin GPU) · arranque: se asienta en ${warm.ms} ms, peor fotograma ${warm.worst} ms`);

// moverse con el teclado
const moved = await page.evaluate(async () => {
  const g = window.__maze.game;
  const p0 = { x: g.player.x, y: g.player.y };
  g.input.keys.add('KeyW');
  await new Promise((r) => setTimeout(r, 1200));
  g.input.keys.delete('KeyW');
  return Math.hypot(g.player.x - p0.x, g.player.y - p0.y);
});
t('El jugador se mueve con el teclado', moved > 0.3, `${moved.toFixed(2)} u`);

// recoger un objeto
const pick = await page.evaluate(async () => {
  const g = window.__maze.game;
  const it = g.items.find((i) => !i.taken && i.floor === g.player.floor);
  if (!it) return { ok: false };
  const before = it.type === 'battery' ? g.player.battery : it.type === 'flare' ? g.player.flares : it.type === 'medkit' ? g.player.health : g.player.codes;
  g.player.x = it.x; g.player.y = it.y;
  await new Promise((r) => setTimeout(r, 250));
  return { ok: it.taken, type: it.type, before };
});
t('Recoger un objeto lo marca como tomado', pick.ok, JSON.stringify(pick));

// escotilla: bajar y subir
const hatch = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world;
  const h = w.hatches[0];
  g.player.floor = 0; g.player.x = h.x + 0.5; g.player.y = h.y + 0.5;
  g.interact();
  await new Promise((r) => setTimeout(r, 150));
  const down = g.player.floor;
  g.interact();
  await new Promise((r) => setTimeout(r, 150));
  const up = g.player.floor;
  return { down, up };
});
t('Las escotillas cambian de piso', hatch.down === 1 && hatch.up === 0, JSON.stringify(hatch));

// puertas: de noche deben cerrarse y bloquear
const doorTest = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world;
  g.player.floor = 0;
  const d = w.doors[0];
  g.cycleT = 600; // DAY_LEN: fuerza el cambio a noche en el próximo update
  window.__doorT = d;
});
// en software/sin GPU el tiempo simulado avanza más lento que el reloj: se espera a la condición
await page.waitForFunction(() => window.__doorT.open < 0.12, { timeout: 60000, polling: 200 }).catch(() => {});
const doorRes = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, d = window.__doorT;
  const awake = g.grievers.filter((x) => x.floor === 0 && x.active).length;
  return { isNight: g.isNight, open: d.open, blocked: w.isBlocked(0, d.x, d.y), awake };
});
t('Las puertas se cierran de noche', doorRes.isNight === true && doorRes.open < 0.12 && doorRes.blocked === true, JSON.stringify(doorRes));
t('De noche salen los Grievers', doorRes.awake > 0, `activos=${doorRes.awake}`);



// ---------------- v13: Los Primeros (campamento y tienda) ----------------
const campT = await page.evaluate(async () => {
  const g = window.__maze.game, c = g.camp, p = g.player;
  p.floor = 0;
  const ids = c.vendors.map((v) => v.id);
  const stalls = (g.world.decor.stalls || []).length;
  const teo = c.vendor('teo');
  // los puestos están juntos: se apartan los demás para que el más cercano sea Teo
  for (const v of c.vendors) if (v !== teo) { v.x += 40; v.y += 40; }
  p.x = teo.x + 1.2; p.y = teo.y; teo.say = '';
  let talk = null; g.on.talk = (d) => { talk = d; };
  g.interact();
  const brann = c.vendor('brann');
  p.coins = 200; p.armor = { head: null, torso: null, arms: null };
  const r1 = c.buy(g, 'brann', 'helmet');
  const r2 = c.buy(g, 'brann', 'vest');
  const coinsAfter = p.coins;
  // la armadura reduce el daño
  p.health = 100; p.invuln = 0; p.serum = 0;
  const hp0 = p.health; g.damagePlayer?.(20, null); const dmgArmor = hp0 - p.health;
  // reorganización nocturna de un sector
  const v0 = g.world.version || 0;
  const moved = g.reshuffleSector?.(3);
  return { ids, stalls, lines: talk?.lines?.length || 0, shop: talk?.shop?.length || 0, task: c.task?.kind,
    armor: { ...p.armor }, r1, r2, coinsAfter, dmgArmor, moved: !!moved, ver: g.world.version > v0,
    rain: typeof g.rain, obj: document.getElementById('objective').textContent, brannStock: Object.keys(brann.stock).length };
});
await page.evaluate(() => window.__maze.ui && (window.__maze.game.on.talk = (d) => window.__maze.ui.openTalk(d)));
t('Hay 4 vendedores (Los Primeros) con su puesto', campT.ids.length === 4 && campT.stalls === 4, JSON.stringify(campT.ids) + ' puestos=' + campT.stalls);
t('Hablar con Teo da historia, encargo y tienda', campT.lines >= 2 && campT.shop >= 3 && !!campT.task, JSON.stringify({ l: campT.lines, s: campT.shop, t: campT.task }));
t('Comprar armadura la equipa y cobra piezas', campT.armor.head === 'helmet' && campT.armor.torso === 'vest' && campT.coinsAfter === 200 - 16 - 26, JSON.stringify(campT.armor) + ' ⚙' + campT.coinsAfter);
// v15: diseños del otro Claude: espadas, cascos, petos, guantes, pantalones y botas
const gearT = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, c = g.camp;
  const { ARMOR, armorReduction } = await import('/src/camp.js');
  const { bladeStats } = await import('/src/combat.js');
  p.coins = 500; g.kills = Math.max(g.kills, 3);
  const b = c.vendor('brann'); b.stock.espada_brann = 1; b.stock.guantes_brann = 1;
  c.buy(g, 'brann', 'espada_brann'); c.buy(g, 'brann', 'guantes_brann');
  const m = c.vendor('mara'); m.stock.botas_cuero = 1; m.stock.pantalon_cuero = 1;
  c.buy(g, 'mara', 'botas_cuero'); c.buy(g, 'mara', 'pantalon_cuero');
  const st = bladeStats(p);
  const nArmor = Object.keys(ARMOR).length;
  return { blade: p.bladeId, weapon: p.weapon, dmg: +st.dmg.toFixed(2), armor: { ...p.armor }, red: +armorReduction(p).toFixed(2), nArmor };
});
t('Diseños: Brann forja la Espada y Mara cose botas/pantalón', gearT.blade === 'espada_brann' && gearT.weapon === 'machete' && gearT.dmg > 1.3 && gearT.armor.hands === 'guantes_brann' && gearT.armor.feet === 'botas_cuero' && gearT.armor.legs === 'pantalon_cuero' && gearT.nArmor >= 25, JSON.stringify(gearT));
t('La armadura reduce el daño', campT.dmgArmor > 0 && campT.dmgArmor < 20, 'daño=' + campT.dmgArmor);
t('De noche un sector puede cambiar de forma', campT.moved && campT.ver, JSON.stringify({ m: campT.moved, v: campT.ver }));
t('Hay sistema de lluvia', campT.rain === 'number', campT.rain);

// ---------------- v14: misiones de los Primeros ----------------
const questT = await page.evaluate(() => {
  const g = window.__maze.game, c = g.camp, p = g.player;
  const silas = c.vendor('silas');
  silas.chapter = 2; silas.lastTalkDay = g.dayCount; // ya habló hoy: sólo misión
  const l1 = c.talk(g, silas).lines.join(' ');
  const st = c.quests.silas;
  const it = g.items.find((x) => x.type === 'compass' && !x.taken);
  const hint = g.hints.some((h) => h.item === it);
  if (it) { g.pickup(it); it.taken = true; }
  const found = c.quests.silas?.state;
  const l2 = c.talk(g, silas).lines.join(' ');
  // Brann: el Acorazado sale de noche
  const brann = c.vendor('brann'); brann.chapter = 2; brann.lastTalkDay = g.dayCount;
  c.talk(g, brann);
  const wasNight = g.isNight; g.isNight = true;
  const gv = g.grievers.find((x) => x.floor === 0 && !x.dead);
  if (gv) { gv.dormant = false; gv.active = true; }
  g.updateElite();
  const elite = g.grievers.find((x) => x.elite);
  if (elite) { elite.dead = true; g.onKill(elite); }
  const plate = g.items.find((x) => x.type === 'alphaplate' && !x.taken);
  if (plate) { g.pickup(plate); plate.taken = true; }
  c.talk(g, brann);
  g.isNight = wasNight;
  return { offered: /brújula/i.test(l1), sector: st?.sector, hint, found, done: c.quests.silas?.state, compass: !!p.upgrades.compass, l2: l2.slice(0, 60),
    elite: !!elite, eliteHp: elite?.maxHp, plate: !!plate, brann: c.quests.brann?.state, torso: p.armor.torso };
});
t('Silas ofrece su misión y marca el sector', questT.offered && questT.sector > 0 && questT.hint, JSON.stringify(questT));
t('Recoger la brújula y entregarla completa la misión', questT.found === 'found' && questT.done === 'done' && questT.compass, JSON.stringify(questT));
t('El Acorazado sale de noche y suelta su placa', questT.elite && questT.eliteHp > 200 && questT.plate, JSON.stringify(questT));
t('Brann forja el Peto del Acorazado', questT.brann === 'done' && questT.torso === 'alpha', JSON.stringify(questT));
t('Siempre hay un objetivo visible', campT.obj.length > 8, campT.obj);

// ---------------- v12: combate ----------------
// helper: deja al jugador en el centro del Área con un Griever delante
const setupDuel = (dist, variant = 'comun') => page.evaluate((dist, variant) => {
  const g = window.__maze.game, p = g.player, w = g.world;
  p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y; p.health = 100; p.stamina = 100; p.atk = null; p.dodge = null; p.acidT = 0;
  const gv = g.grievers.find((x) => x.floor === 0 && !x.dead);
  for (const o of g.grievers) if (o !== gv && o.floor === 0) o.sleep();
  gv.variant = variant; gv.elite = false;
  gv.wake(p.x + Math.cos(p.dir) * dist, p.y + Math.sin(p.dir) * dist, 110);
  gv.hp = gv.maxHp; gv.atk = null; gv.attackCd = 99; gv.stun = 0;
  window.__gv = gv;
  return { hp: gv.hp };
}, dist, variant);

await setupDuel(2.0);
const combo = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, gv = window.__gv;
  if (!p.weapons.includes('machete')) p.weapons.push('machete');
  p.weapon = 'machete';
  const hp0 = gv.hp; let maxI = 0;
  const t0 = performance.now();
  while (performance.now() - t0 < 6000 && maxI < 2) {
    g.input.press.attack = true;
    await new Promise((r) => setTimeout(r, 60));
    gv.x = p.x + Math.cos(p.dir) * 2; gv.y = p.y + Math.sin(p.dir) * 2; gv.attackCd = 99;
    if (p.atk) maxI = Math.max(maxI, p.atk.i);
  }
  await new Promise((r) => setTimeout(r, 600));
  return { hp0, hp: gv.hp, maxI, blood: g.combat.blood.length };
});
t('Combo de machete: encadena 3 golpes', combo.maxI >= 2, JSON.stringify(combo));
t('Los golpes dañan al Griever y salpican sangre', combo.hp < combo.hp0 && combo.blood > 0, JSON.stringify(combo));

await setupDuel(9);
const bow = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, gv = window.__gv;
  if (!p.weapons.includes('bow')) p.weapons.push('bow');
  p.weapon = 'bow'; p.arrows = 5; p.pitch = 0.02;
  const hp0 = gv.hp, a0 = p.arrows;
  g.input._hold('test', true);
  const t0 = performance.now();
  while (p.draw < 1 && performance.now() - t0 < 8000) { await new Promise((r) => setTimeout(r, 50)); gv.attackCd = 99; }
  const draw = p.draw;
  g.input._hold('test', false);
  const t1 = performance.now();
  while (gv.hp === hp0 && performance.now() - t1 < 6000) { await new Promise((r) => setTimeout(r, 50)); gv.attackCd = 99; }
  // con 35% de rotura, la flecha o queda clavada o deja astillas
  return { draw, hp0, hp: gv.hp, arrowsLeft: p.arrows, a0, stuck: g.combat.arrows.some((a) => a.stuckTo === gv) || g.combat.splinters.length > 0 };
});
t('Arco: mantener tensa y soltar dispara', bow.draw >= 0.99 && bow.arrowsLeft === bow.a0 - 1, JSON.stringify(bow));
t('La flecha se clava (o se rompe en astillas) y hiere al Griever', bow.hp < bow.hp0 && bow.stuck, JSON.stringify(bow));

const bow2 = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, cb = g.combat;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const gr of g.grievers) { gr.x += 400; }
  // cancelar: tensar y soltar sobre ✕ no dispara
  p.arrows = 3; p.arrowsWorn = 0; p.weapon = 'bow';
  g.input._hold('test', true);
  await wait(400);
  const drew = p.draw;
  const traj = cb.trajectory(p.draw);
  g.input.press.cancelAim = true;
  await wait(120);
  g.input._hold('test', false);
  await wait(200);
  const afterCancel = p.arrows;
  // una flecha gastada (2º disparo) se rompe a menudo al impactar (≥55 %)
  const n0 = cb.splinters.length;
  let broke = false;
  for (let k = 0; k < 30 && !broke; k++) broke = cb.maybeBreak({ shots: 2, x: p.x, y: p.y, h: 1, vx: 1, vy: 0, dead: false, stuckTo: null }, 0);
  // una nueva nunca se rompe con probabilidad 0
  const keep = cb.maybeBreak({ shots: 1, x: p.x, y: p.y, h: 1, vx: 1, vy: 0 }, 0);
  // recoger una flecha clavada la devuelve gastada
  const ar = { stuck: true, stuckTo: null, floor: p.floor, x: p.x + 0.4, y: p.y, h: 0.03, t: 0, dead: false, trail: [] };
  cb.arrows.push(ar);
  const w0 = p.arrowsWorn;
  await wait(200);
  return { drew, pts: traj.pts.length, hit: !!traj.hit, afterCancel, broke, splinters: cb.splinters.length - n0, keep, worn: p.arrowsWorn - w0, picked: ar.dead };
});
t('Arco: ✕ cancela el disparo sin gastar flecha', bow2.drew > 0 && bow2.afterCancel === 3, JSON.stringify(bow2));
t('Arco: la trayectoria prevista tiene puntos y punto de impacto', bow2.pts > 3 && bow2.hit, JSON.stringify(bow2));
t('Flecha: en su 2º uso se rompe y deja astillas; nueva no', bow2.broke && bow2.splinters > 0 && !bow2.keep, JSON.stringify(bow2));
t('Flecha recogida vuelve gastada (1 uso)', bow2.picked && bow2.worn === 1, JSON.stringify(bow2));

await setupDuel(4.5);
const gAtk = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, gv = window.__gv;
  p.weapon = 'fists';
  gv.attackCd = 0; gv.state = 1;
  let sawWind = false;
  const t0 = performance.now();
  while (p.health >= 100 && performance.now() - t0 < 10000) {
    await new Promise((r) => setTimeout(r, 30));
    if (gv.atk && gv.atk.phase === 'wind') sawWind = true;
  }
  return { health: p.health, sawWind, blood: !!g.bloodFx?.active };
});
t('El Griever avisa (se prepara) y luego ataca', gAtk.sawWind && gAtk.health < 100, JSON.stringify(gAtk));
t('Al recibir un golpe aparece sangre en pantalla', gAtk.blood, JSON.stringify(gAtk));

await setupDuel(4.5);
const dodge = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, gv = window.__gv;
  gv.attackCd = 0; gv.state = 1;
  let dodged = false;
  const t0 = performance.now();
  // esquiva al final del aviso, justo antes de que se lance (lo que ve el jugador:
  // el Griever se encoge y se compromete). Antes se pulsaba ya en pleno golpe, con
  // cero fotogramas de margen: pasaba o fallaba según cayera el fotograma (M7C)
  while (performance.now() - t0 < 10000) {
    await new Promise((r) => setTimeout(r, 5));
    if (gv.atk && ((gv.atk.phase === 'wind' && gv.atk.t >= gv.atk.wind * 0.8) || gv.atk.phase === 'strike')) { dodged = gv.atk.phase; g.input.press.dodge = true; break; }
  }
  const h0 = p.health;
  await new Promise((r) => setTimeout(r, 900));
  return { h0, h: p.health, dodging: dodged };
});
t('Esquivar a tiempo evita el golpe', dodge.h >= dodge.h0, JSON.stringify(dodge));

// ---------------- v16: tipos de Griever ----------------
const mix = await page.evaluate(() => {
  const g = window.__maze.game, c = {};
  for (const x of g.grievers) c[x.variant] = (c[x.variant] || 0) + 1;
  return c;
});
t('Hay Grievers de varios tipos en el Laberinto', mix.comun > 0 && (mix.acechador || 0) + (mix.bruto || 0) + (mix.escupidor || 0) >= 3, JSON.stringify(mix));

await setupDuel(2.0, 'bruto');
const armor = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, gv = window.__gv;
  gv.fx = -Math.cos(p.dir); gv.fy = -Math.sin(p.dir); // mirando al jugador
  const h0 = gv.hp; g.combat.damageGriever(gv, 40, 0.3, 1); const front = h0 - gv.hp;
  gv.hp = h0; gv.fx = Math.cos(p.dir); gv.fy = Math.sin(p.dir); // de espaldas
  g.combat.damageGriever(gv, 40, 0.3, 1); const back = h0 - gv.hp;
  return { front: +front.toFixed(1), back: +back.toFixed(1), big: gv.maxHp, scale: gv.V.scale };
});
t('Bruto: la coraza frontal desvía y por la espalda duele', armor.front < armor.back * 0.4 && armor.scale > 1.2, JSON.stringify(armor));

// de día (si era de noche, al amanecer se retiran: se fija antes del duelo)
await page.evaluate(() => { window.__maze.game.cycleT = 0; });
await wait(250);
await setupDuel(3.2, 'bruto');
const slam = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, gv = window.__gv;
  g.cycleT = 0; gv.attackCd = 0; gv.state = 1;
  const h0 = p.health; let kind = null; const t0 = performance.now();
  while (performance.now() - t0 < 8000 && p.health === h0) { await new Promise((r) => setTimeout(r, 20)); if (gv.atk) kind = kind || gv.atk.kind; if (gv.atk) gv.atk.kind === 'swipe' && (gv.atk.kind = 'slam'); }
  return { h0, h: p.health, kind, shocks: (g.combat.shocks || []).length };
});
t('Bruto: el pisotón golpea en área', slam.h < slam.h0, JSON.stringify(slam));

await setupDuel(7, 'acechador');
const leap = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, gv = window.__gv;
  g.cycleT = 0; gv.attackCd = 0; gv.state = 1; gv.alertTimer = 10;
  const h0 = p.health; let maxH = 0, kind = null; const t0 = performance.now();
  while (performance.now() - t0 < 8000 && p.health === h0) { await new Promise((r) => setTimeout(r, 15)); maxH = Math.max(maxH, gv.jumpH || 0); if (gv.atk) kind = kind || gv.atk.kind; }
  return { h0, h: p.health, kind, jump: +maxH.toFixed(2), hp: gv.maxHp };
});
t('Acechador: salta desde lejos y te alcanza', leap.kind === 'leap' && leap.jump > 0.5 && leap.h < leap.h0, JSON.stringify(leap));

await setupDuel(10, 'escupidor');
const spit = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, gv = window.__gv;
  g.cycleT = 0; gv.attackCd = 0; gv.state = 1; gv.alertTimer = 10;
  const h0 = p.health; let flew = false, pool = false; const t0 = performance.now();
  while (performance.now() - t0 < 9000 && !(p.acidT > 0)) { await new Promise((r) => setTimeout(r, 15)); flew = flew || g.spits.length > 0; pool = pool || g.acidPools.length > 0; }
  await new Promise((r) => setTimeout(r, 600));
  return { h0, h: +p.health.toFixed(1), flew, acid: p.acidT > 0 || p.health < h0 - 10, kept: +Math.hypot(gv.x - p.x, gv.y - p.y).toFixed(1) };
});
t('Escupidor: escupe ácido que quema', spit.flew && spit.h < spit.h0 && spit.acid, JSON.stringify(spit));

await setupDuel(10, 'escupidor');
const spitDodge = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, gv = window.__gv;
  g.cycleT = 0; gv.attackCd = 0; gv.state = 1; gv.alertTimer = 10;
  const h0 = p.health; const t0 = performance.now(); let flew = false;
  // el corredor se aparta de lado en cuanto sale la bola
  while (performance.now() - t0 < 6000) {
    await new Promise((r) => setTimeout(r, 15));
    if (g.spits.length && !flew) { flew = true; g.input.keys.add('KeyA'); g.input.keys.add('ShiftLeft'); }
    if (flew && !g.spits.length) break;
  }
  g.input.keys.delete('KeyA'); g.input.keys.delete('ShiftLeft');
  gv.attackCd = 99;
  return { h0, h: p.health, flew };
});
t('Escupidor: apartarse de lado esquiva el ácido', spitDodge.flew && spitDodge.h >= spitDodge.h0, JSON.stringify(spitDodge));

// ---------------- v19: el Pálido ----------------
const pal = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, w = g.world, out = {};
  const pals = g.grievers.filter((o) => o.variant === 'palido');
  out.n = pals.length; out.lurk = pals.filter((o) => o.dayLurker).length;
  out.paired = pals.every((o) => g.grievers[o.partnerId]?.partnerId === o.id);
  // las pruebas anteriores duermen a todos: se repone el estado de día
  for (const o of pals) { if (o.dead || o.dormant) { o.wake(o.home.x, o.home.y, 100); } if (!o.dayLurker) o.sleep(); }
  out.day = pals.map((o) => (o.dormant ? 'z' : 'a')).join('');
  const st = g.state; g.state = 'frozen';
  for (const o of g.grievers) if (o.variant !== 'palido') o.sleep();
  g.isNight = false; p.floor = 0; p.health = 100; p.flashOn = false; p.dodge = null;
  const L = pals.find((o) => o.dayLurker && !o.dead);
  L.x = L.home.x; L.y = L.home.y; L.state = 0; L.atk = null; L.attackCd = 0; L.stun = 0;
  const spot = (r0) => { for (let r = r0; r > 2.5; r -= 0.5) for (let k = 0; k < 64; k++) { const a = k * 0.0982, x = L.x + Math.cos(a) * r, y = L.y + Math.sin(a) * r; if (!w.circleBlocked(0, x, y, 1) && w.hasLineOfSight(0, L.x, L.y, x, y, 30)) return { x, y }; } return null; };
  // M7A: el reloj de la partida avanza como en el bucle real: el turno de ataques
  // (rules.attackSlotFree: game.time - game.atkStartT < ATK_GAP) se libera con el tiempo
  // y, con el reloj parado, la primera embestida fallida lo retenía para siempre
  const run = (s, f) => { for (let t = 0; t < s; t += 1 / 30) { f?.(); g.time += 1 / 30; L.update(1 / 30, g); } };
  let c = spot(9); p.x = c.x; p.y = c.y;
  run(2, () => { p.moving = true; p.crouch = true; p.sprinting = false; p.running = false; });
  out.crouch = L.state;
  c = spot(12); p.x = c.x; p.y = c.y; p.crouch = false;
  run(0.5, () => { p.moving = true; p.sprinting = true; p.running = true; });
  out.sprint = L.state;
  p.moving = false; p.sprinting = false; p.running = false;
  p.regenT = 0; out.h0 = p.health; let hMin = p.health;
  run(8, () => { hMin = Math.min(hMin, p.health); }); out.h = +hMin.toFixed(1);
  g.isNight = true; L.atk = null; L.attackCd = 5; L.recoilCd = 0;
  c = spot(6); p.x = c.x; p.y = c.y; p.flashOn = true; p.battery = 100;
  out.recoil = false;
  run(1.5, () => { p.dir = Math.atan2(L.y - p.y, L.x - p.x); if (L.lightFlee) out.recoil = true; });
  p.flashOn = false; p.x = w.decor.box.x0; p.y = w.decor.box.y0;
  g.wakeGrieversForNight(); out.night = pals.map((o) => (o.dormant ? 'z' : 'a')).join('');
  g.isNight = false; g.retireGrievers(); out.dawn = pals.map((o) => (o.dormant ? 'z' : 'a')).join('');
  const cu = p.mats.cuero; g.combat.damageGriever(L, 9999, 0.5, 1); out.cuero = p.mats.cuero - cu; out.dead = L.dead;
  for (const o of pals) o.atk = null;
  g.state = st;
  return out;
});
t('V19: el Pálido — 8 por partida en parejas, la mitad acecha de día', pal.n === 8 && pal.lurk === 4 && pal.paired && pal.day === 'azazazaz', JSON.stringify(pal));
t('V19: el Pálido no oye al que pasa agachado, salta sobre el que corre y ataca', pal.crouch === 0 && pal.sprint === 1 && pal.h < pal.h0, JSON.stringify(pal));
t('V19: la linterna en la cara hace recular al Pálido', pal.recoil, JSON.stringify(pal));
t('V19: de noche salen todos; al amanecer los nocturnos se van; dejan piel (cuero)', pal.night === 'aaaaaaaa' && pal.dawn === 'azazazaz' && pal.dead && pal.cuero >= 1, JSON.stringify(pal));

// ---------------- v17: exploración ----------------
await page.evaluate(() => {
  const g = window.__maze.game;
  g.cycleT = 0; g.isNight = false;
  for (const o of g.grievers) o.sleep();
  g.player.health = 100; g.player.acidT = 0; g.player.crouch = false; g.player.dodge = null; g.player.atk = null;
});
const gen = await page.evaluate(() => {
  const e = window.__maze.game.explore, k = {};
  for (const t of e.traps) k[t.kind] = (k[t.kind] || 0) + 1;
  return { remains: e.remains.length, edda: e.remains.some((r) => r.edda), traps: k, beetles: e.beetles.length, eddaMarks: e.marks.filter((m) => m.edda).length, notes: e.notes.length, wall: !!e.wall };
});
t('V17: restos, trampas, escarabajos, rastro de Edda y Muro generados', gen.remains >= 10 && gen.edda && gen.traps.darts && gen.traps.pit && gen.traps.blade && gen.beetles >= 15 && gen.eddaMarks >= 4 && gen.notes === 3 && gen.wall, JSON.stringify(gen));

const loot = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, e = g.explore;
  const r = e.remains.find((x) => !x.edda && !x.looted && x.floor === 0);
  p.floor = 0; p.x = r.x + 0.6; p.y = r.y; p.crouch = false;
  const sum = () => Object.values(p.mats).reduce((a, b) => a + b, 0);
  const m0 = sum(), c0 = p.coins, hint = e.hint(p);
  g.input.press.use = true;
  await new Promise((res) => setTimeout(res, 250));
  return { m0, m: sum(), c0, c: p.coins, looted: r.looted, hint };
});
t('V17: registrar los restos de un Caído da materiales y piezas', loot.looted && loot.m > loot.m0 && loot.c > loot.c0 && /registrar/.test(loot.hint), JSON.stringify(loot));

// helper: ponerse en el pasillo de una trampa
const atTrap = (kind, along = 0, floor = 0, crouch = false) => page.evaluate((kind, along, floor, crouch) => {
  const g = window.__maze.game, p = g.player, e = g.explore;
  const t = e.traps.find((x) => x.kind === kind && x.floor === floor && !x.disarmed && !x.open && x.fire < 0);
  p.floor = floor; p.x = t.x + (t.ax === 'x' ? along : 0); p.y = t.y + (t.ax === 'y' ? along : 0);
  p.health = 100; p.stuckT = 0; p.crouch = crouch; p.dodge = null;
  window.__t = t;
  return { ax: t.ax };
}, kind, along, floor, crouch);

await atTrap('darts', 2.6);
const chalk = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, e = g.explore, t = window.__t;
  p.dir = t.ax === 'x' ? Math.PI / 2 : 0; // mirando al muro lateral
  const n0 = e.marks.length, c0 = p.chalk;
  g.input.press.chalk = true;
  await new Promise((res) => setTimeout(res, 200));
  const m = e.marks[e.marks.length - 1];
  return { n0, n: e.marks.length, c0, c: p.chalk, side: m?.side, nx: m?.nx, ny: m?.ny };
});
t('V17: la tiza marca el muro con una flecha (y se gasta)', chalk.n === chalk.n0 + 1 && chalk.c === chalk.c0 - 1 && Math.abs(chalk.side) === 1, JSON.stringify(chalk));

await atTrap('darts', 0);
const darts = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  const h0 = p.health;
  // los dardos salen a los 0,38 s de juego: con GL por software el juego va a ~0,4×, así que
  // se espera al disparo (máx. 4 s reales) en vez de un tiempo fijo de reloj
  const t0 = performance.now();
  while (!window.__t.shot && performance.now() - t0 < 4000) await new Promise((res) => setTimeout(res, 50));
  await new Promise((res) => setTimeout(res, 150));
  return { h0, h: p.health, fired: window.__t.shot || window.__t.fire >= 0, darts: g.explore.darts.length, ms: Math.round(performance.now() - t0) };
});
t('V17: pisar una losa trampa dispara los dardos', darts.h < darts.h0 && darts.fired, JSON.stringify(darts));

await atTrap('darts', 0, 0, true);
const crouchDarts = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  const h0 = 100;
  await new Promise((res) => setTimeout(res, 900));
  const t = window.__t, fired = t.fire >= 0;
  const hWalk = p.health; // antes de desmontar: desmontar da XP y puede subir de nivel (más vida)
  // agachado y con ⚡: se desmonta y da hierro
  const fe0 = p.mats.hierro;
  t.spotted = true;
  g.input.press.use = true;
  await new Promise((res) => setTimeout(res, 200));
  p.crouch = false;
  return { h0, h: hWalk, fired, disarmed: t.disarmed, fe0, fe: p.mats.hierro };
});
t('V17: agachado cruzas la losa sin dispararla', crouchDarts.h >= crouchDarts.h0 && !crouchDarts.fired, JSON.stringify(crouchDarts));
t('V17: agachado se desmonta la trampa (da hierro)', crouchDarts.disarmed && crouchDarts.fe > crouchDarts.fe0, JSON.stringify(crouchDarts));

await atTrap('pit', 0);
const pit = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, t = window.__t;
  const h0 = 100;
  await new Promise((res) => setTimeout(res, 300));
  return { h0, h: p.health, open: t.open, stuck: p.stuckT > 0, out: Math.hypot(p.x - t.x, p.y - t.y) };
});
t('V17: el foso tapado cede: daño, atrapado y sales por el borde', pit.h < pit.h0 && pit.open && pit.stuck && pit.out > 1, JSON.stringify(pit));

const pitG = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, e = g.explore;
  const t = e.traps.find((x) => x.kind === 'pit' && x.floor === 0 && !x.open);
  p.x = t.x + (t.ax === 'x' ? 20 : 0); p.y = t.y + (t.ax === 'y' ? 20 : 0); p.stuckT = 0;
  const gv = g.grievers.find((x) => x.floor === 0);
  gv.wake(t.x, t.y, 110); gv.hp = gv.maxHp; gv.attackCd = 99; gv.pitT = 0;
  const hp0 = gv.hp;
  await new Promise((res) => setTimeout(res, 300));
  const r = { hp0, hp: gv.hp, open: t.open, stun: gv.stun > 0 || gv.dead };
  gv.sleep();
  return r;
});
t('V17: un Griever cae en el foso (daño y aturdido)', pitG.hp < pitG.hp0 && pitG.open && pitG.stun, JSON.stringify(pitG));

const beetle = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, e = g.explore;
  for (const o of g.grievers) o.sleep();
  const b = e.beetles.find((x) => x.floor === 0 && x.alive);
  b.cd = 0; b.fleeT = 0; b.dir = 1;
  p.floor = 0; p.crouch = false; p.health = 100;
  p.x = b.x + b.nx * 3; p.y = b.y + b.ny * 3; p.dir = Math.atan2(-b.ny, -b.nx);
  e.watchedT = 0;
  await new Promise((res) => setTimeout(res, 300));
  const seen = b.cd > 0, watched = e.watchedT > 0;
  // y con el machete, de cerca
  p.x = b.x + b.nx * 1.1; p.y = b.y + b.ny * 1.1; b.h = 1.2;
  const c0 = p.mats.circuito;
  const hit = e.meleeHit(2.8, 1.15);
  return { seen, watched, hit, alive: b.alive, c0, c: p.mats.circuito };
});
t('V17: un escarabajo de CRUEL te ve y avisa', beetle.seen && beetle.watched, JSON.stringify(beetle));
t('V17: romper un escarabajo da un circuito', beetle.hit && !beetle.alive && beetle.c === beetle.c0 + 1, JSON.stringify(beetle));

const forge = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, c = g.camp;
  p.mats = { hierro: 0, cuero: 0, aguijon: 0, circuito: 0 };
  p.coins = 200; p.upgrades.quiet = false;
  const lack = c.buy(g, 'brann', 'quiet');
  p.mats.cuero = 5;
  const c0 = p.coins;
  const ok = c.buy(g, 'brann', 'quiet');
  const list = c.shopList(g, c.vendor('brann')).find((x) => x.id === 'temper');
  return { lack, ok, quiet: !!p.upgrades.quiet, cuero: p.mats.cuero, paid: c0 - p.coins, matsTxt: list?.matsTxt };
});
t('V17: la forja de Brann pide materiales y los gasta', /Faltan/.test(forge.lack) && forge.quiet && forge.cuero === 2 && forge.paid === 8 && /🔩/.test(forge.matsTxt), JSON.stringify(forge));

const edda = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, c = g.camp, e = g.explore;
  const r = e.remains.find((x) => x.edda);
  e.loot(r);
  const v = c.vendor('brann'); v.chapter = Math.max(v.chapter, 3); v.lastTalkDay = g.dayCount;
  p.upgrades.temper = false;
  const d = c.talk(g, v);
  const names = e.wallNames().find((n) => n.name === 'Edda');
  return { tag: p.eddaTag, state: c.edda?.state, temper: !!p.upgrades.temper, disc: c.forgeDiscount, line: d.lines.some((l) => /martillo/.test(l)), wall: names?.state };
});
t('V17: llevar la chapa de Edda a Brann cierra su historia', edda.tag && edda.state === 'done' && edda.temper && edda.disc === 0.5 && edda.line && edda.wall === 'dead', JSON.stringify(edda));

const sv = await page.evaluate(() => {
  const g = window.__maze.game, e = g.explore;
  g.saveNow();
  const d = JSON.parse(localStorage.getItem('mazerunner.slot.' + (JSON.parse(localStorage.getItem('mazerunner.slots.meta') || '{}').active || 1)));
  const n = d.explore?.marks?.length, looted = d.explore?.remains?.filter((r) => r.looted).length;
  // recargar sobre el mismo estado
  const before = e.remains.filter((r) => r.looted).length;
  e.remains.forEach((r) => { r.looted = false; });
  e.load(d.explore);
  return { saved: !!d.explore, n, looted, before, after: e.remains.filter((r) => r.looted).length, mats: !!d.player.mats };
});
t('V17: la exploración se guarda y se recupera', sv.saved && sv.n > 0 && sv.looted === sv.before && sv.after === sv.before && sv.mats, JSON.stringify(sv));

// ---------- V17.2: modelos del pack (vegetación, armas)
await page.waitForFunction(() => {
  const r = window.__maze.game.renderer;
  let nat = 0; r.props?.root.traverse((o) => { if (o.userData?.nature) nat++; });
  return nat > 10;
}, { timeout: 20000 }).catch(() => {});
const pack = await page.evaluate(async () => {
  const g = window.__maze.game, r = g.renderer, p = g.player, c = g.camp;
  let nat = 0, tris = 0; r.props?.root.traverse((o) => { if (o.userData?.nature) { nat++; tris += o.count; } });
  // mejora progresiva: aquí (GL por software) se queda con los árboles simples;
  // se comprueba que el cambio funciona en los dos sentidos
  const prev = r._natureOn;
  r._setNature(true);
  const procHidden = r.props.nature.visible && r.props.trees.children.every((m) => !m.visible);
  r._setNature(false);
  const back = !r.props.nature.visible && r.props.trees.children.every((m) => m.visible);
  r._setNature(prev === true);
  p.mats = { hierro: 0, cuero: 0, aguijon: 0, circuito: 0 }; p.coins = 300;
  const lack = c.buy(g, 'brann', 'hacha_area');
  p.mats.hierro = 3; const c0 = p.coins;
  const expect = Math.ceil(22 * (c.forgeDiscount || 1));
  const ok = c.buy(g, 'brann', 'hacha_area');
  const bought = { blade: p.bladeId, weapon: p.weapon, hierro: p.mats.hierro, paid: c0 - p.coins, expect };
  await new Promise((res) => setTimeout(res, 400));
  // M6A: la 1.ª persona ya no existe; se mira el arma del personaje (3.ª persona)
  let act = null; r.charGroup.traverse((o) => { if (o.userData?.actor && o.userData.weapons) act = o.userData; });
  const W = act?.weapons || r.charGroup.userData.weapons || {};
  let vmBlade = null; W.machete?.traverse((o) => { if (o.userData?.bladeId) vmBlade = o.userData.bladeId; });
  let rack = 0; r.scene.traverse((o) => { if (o.userData?.packDeco) rack++; });
  return { nat, instances: tris, procHidden, back, natureOn: prev, lack, ok, ...bought, vmBlade, spear: (() => { let f = false; W.spear?.traverse((o) => { if (o.userData?.forgedSpear) f = true; }); return f; })(), rack };
});
t('V17.2: el Área tiene árboles, arbustos y hierba de verdad (y vuelve a los simples si no da)', pack.nat > 10 && pack.instances > 150 && pack.procHidden && pack.back, JSON.stringify({ nat: pack.nat, inst: pack.instances, hid: pack.procHidden, back: pack.back, on: pack.natureOn }));
t('V17.2/M4.2b: lanza forjada detallada y los puestos usan los modelos nuevos', pack.spear && pack.rack >= 2, JSON.stringify({ spear: pack.spear, rack: pack.rack }));
t('V17.2: Brann forja el hacha (pide hierro) y se ve en la mano', /Faltan/.test(pack.lack) && pack.blade === 'hacha_area' && pack.weapon === 'machete' && pack.hierro === 1 && pack.paid === pack.expect && pack.vmBlade === 'hacha_area', JSON.stringify(pack));

// daño y muerte
const death = await page.evaluate(async () => {
  const g = window.__maze.game;
  g.cycleT = 0; // vuelve a ser de día para no complicar
  g.player.health = 1;
  g.damagePlayer(50);
  await new Promise((r) => setTimeout(r, 200));
  return { health: g.player.health, state: g.state, death: !!g.lastDeath };
});
// E2: la muerte se aplica entera al instante (ya has reaparecido en el Área
// detrás de la pantalla de muerte), por eso la vida ya no es 0
t('El daño letal termina la partida', death.state === 'dead' && death.death, JSON.stringify(death));

// reiniciar y forzar victoria
await page.evaluate(() => { window.__maze.game.quit(); window.__maze.ui.showPanel('panelTitle'); });
await wait(150);
await page.evaluate(() => { document.getElementById('btnNewGame').click(); document.getElementById('btnStart').click(); });
await wait(250);
// con partida guardada, «Nueva partida» pide un segundo toque
if (await page.evaluate(() => window.__maze.game.state !== 'play')) await page.evaluate(() => document.getElementById('cfYes').click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => window.__maze.game.skipIntro(true));
const win = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world;
  g.player.floor = 0;
  g.player.codes = 3;
  // v21: de pie junto al panel del Agujero (en el Acantilado)
  const pan = w.cliff.panel; g.player.x = pan.x - 1.6; g.player.y = pan.y + (pan.face > 0 ? 1.2 : -1.2);
  g.interact(); // v21: en la salida se abre el panel del Agujero
  const panelOpen = !document.getElementById('panelSeq')?.classList.contains('hidden');
  g.seq.order.forEach((s) => g.seq.press(s));
  for (let k = 0; k < 100 && !g.escape?.active && g.state !== 'win'; k++) await new Promise((r) => setTimeout(r, 100));
  if (!panelOpen) return { state: 'panel-no-abierto' };
  // v22: la clave abre el Agujero y empieza la Huida; se llega a la salida
  if (!g.escape?.active) return { state: 'sin-huida' };
  g.player.x = g.escape.goal.x; g.player.y = g.escape.goal.y;
  g.escape.update(0.05);
  await new Promise((r) => setTimeout(r, 300));
  const local = JSON.parse(localStorage.getItem('mazerunner.scores.v1') || '[]');
  const out = { state: g.state, scores: local.length, inside: !!g.legacy?.inside() };
  // M6B-2: la Huida lleva a la Cámara del Custodio; el final con epílogo queda
  // para el cooperativo y la expedición asistida (game.win), que se prueba aquí
  g.win();
  out.after = g.state;
  return out;
});
t('Panel del Agujero → Huida → salida de CRUEL → Cámara del Custodio (la marca de la clasificación se apunta)', win.state === 'play' && win.inside && win.scores >= 1 && win.after === 'win', JSON.stringify(win));
const outroOk = await page.waitForFunction(() => !document.getElementById('panelEnd').classList.contains('hidden'), { timeout: 25000 }).then(() => true).catch(() => false);
const outroTxt = await page.evaluate(() => document.getElementById('endEpilogue').textContent.slice(0, 60));
t('La escena de salida termina en el epílogo', outroOk && outroTxt.length > 10, outroTxt);

console.log(errors.length ? '\n❌ ERRORES JS:\n' + errors.join('\n') : '\n✅ 0 errores JS en toda la prueba');
await browser.close();
process.exit(fails || errors.length ? 1 : 0);
