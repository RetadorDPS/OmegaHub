/* Misión 09 — Experiencia estilizada: prueba automática de extremo a extremo.
   1. Menú principal (M12): sólo el juego original, sin selector de experiencias; la
      estilizada sigue en estilo.html (código y datos intactos, fuera del menú).
   2. Partidas independientes: una partida original guardada no cambia al jugar la estilizada.
   3. La estilizada no descarga el renderizador del original, ni el original la estilizada.
   4. Ranuras propias (mr_estilo_v1): nueva, guardar, continuar con el estado restaurado.
   5. Reglas: movimiento con colisiones, combate, criaturas, minijefe, guardián, botín,
      secretos, parkour, descanso, muerte, equipo y armería, tienda.
   6. Volver al menú principal.
   Uso: node tools/test-estilo.mjs [http://localhost:8010]
   (SwiftShader: comprueba funciones, no rendimiento de un móvil.) */
import puppeteer from 'puppeteer-core';
const BASE = process.argv[2] || 'http://localhost:8010';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
const reqs = [];
let estiloReqs = null; // peticiones desde que se navega a estilo.html
page.on('request', (r) => {
  reqs.push(r.url());
  if (/estilo\.html/.test(r.url()) && r.isNavigationRequest()) estiloReqs = [];
  else if (/index\.html/.test(r.url()) && r.isNavigationRequest()) estiloReqs = null;
  if (estiloReqs) estiloReqs.push(r.url());
  return /fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue();
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 960, height: 540 });
let ok = 0, fail = 0;
const check = (name, cond, info = '') => { console.log(`${cond ? '✅' : '❌'} ${name}${info ? ' — ' + info : ''}`); cond ? ok++ : fail++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 1 · menú y partida original
await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 60000 });
const menu = await page.evaluate(() => ({ sel: !!document.querySelector('#expOriginal, #expEstilo'), link: [...document.querySelectorAll('#panelTitle a')].filter((a) => a.offsetParent && /estilo\.html/.test(a.getAttribute('href') || '')).length }));
check('Menú (M12): sin selector de experiencias ni enlace visible a la estilizada', !menu.sel && !menu.link, JSON.stringify(menu));
await page.evaluate(() => document.getElementById('btnNewGame')?.click());
await page.type('#inpName', 'Original');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
await wait(1500);
await page.evaluate(() => { const g = window.__maze.game; g.saveGame?.(); g.save?.(); });
await wait(500);
const snap = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
check('Original: partida guardada', Object.keys(snap).length > 0, Object.keys(snap).join(', '));
check('Original no descarga la estilizada', !reqs.some((u) => /\/estilo\//.test(u)));

// 2 · a la estilizada desde el menú
reqs.length = 0;
await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.goto(`${BASE}/estilo.html?x=${Date.now()}`, { waitUntil: 'load' });   // M12: fuera del menú; se abre directamente
await page.waitForSelector('#partidas [data-new="0"]', { timeout: 30000 });
check('Estilizada: pantalla de partidas propia', true);
await page.click('#partidas [data-new="0"]');
const t0 = Date.now();
await page.waitForFunction(() => window.lab && lab.G && document.querySelector('#carga').hidden, { timeout: 300000 });
check('Estilizada: carga', true, ((Date.now() - t0) / 1000).toFixed(1) + ' s (SwiftShader)');
const bad = (estiloReqs || []).filter((u) => /src\/(main|render3d|world3d|game|maze3d|hud)\.js/.test(u));
check('Estilizada no descarga el renderizador original', estiloReqs && estiloReqs.length > 10 && !bad.length, bad.join(' ') || (estiloReqs?.length + ' peticiones propias'));
const r = await page.evaluate(async () => {
  const { G, W } = lab, p = G.p, S = G.S;
  const out = {};
  const sim = (sec, fn) => { for (let i = 0, n = Math.round(sec * 30); i < n; i++) { fn && fn(i); G.step(1 / 30); } };
  const place = (x, z, r = 0) => { for (const rr of [r, r + 0.6, r + 1.2]) for (let a = 0; a < 6.3; a += 0.25) { const xx = x + Math.sin(a) * rr, zz = z + Math.cos(a) * rr; if (G.legal(p, xx, zz, W.ground(xx, zz))) { Object.assign(p, { x: xx, z: zz, y: W.ground(xx, zz), mv: null }); return true; } } return false; };
  const dist = (e) => Math.hypot(e.x - p.x, e.z - p.z);
  // Área y oficios
  out.area = { sector: lab.info().sector, npcs: lab.npcs.length, maniquis: lab.maniquis.length, tiendas: W.things.filter((t) => t.k === 'tienda').length, equipo: { ...p.armor }, arma: p.wid, escudo: p.shield };
  // Arte 10: el arsenal élite se ve puesto y tapa el cuerpo base; al quitar el yelmo vuelve la cara
  {
    const frames = () => new Promise((res) => { let n = 0; const f = () => (++n > 3 ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    await frames();
    const u = lab.hero.obj.userData, P = u.meshes.parts;
    const el = []; lab.hero.obj.traverse((o) => { if (o.name.startsWith('élite_') && o.visible) el.push(o.name); });
    // visible de verdad: ella y todos sus antecesores
    const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    const helms = () => { let n = 0; u.head.traverse((o) => { if (o.name === 'Pleamar' && shown(o)) n++; }); return n; };
    const face = () => { let n = 0; u.head.traverse((o) => { if (o.isMesh && o.name !== 'Pleamar' && shown(o)) n++; }); return n; };
    const helm = helms(), face0 = face();
    const e = { piezas: el.length, yelmo: helm, caraTapada: face0 === 0, cuerpo: Object.entries(P).filter(([k]) => /Body$|Legs/.test(k)).some(([, m]) => m.visible), escudo: !!u.shield?.visible, red: +G.stats.red.toFixed(2) };
    G.equip('casco_cuero'); await frames();
    e.sinYelmo = { yelmo: helms(), cara: face() > 0 };
    G.equip('yelmo_pleamar'); await frames();
    out.elite = e;
  }
  // movimiento y colisiones: andar contra un muro no lo atraviesa
  const x0 = p.x, z0 = p.z;
  G.input.x = 0; G.input.z = 1; sim(1); G.input.z = 0;
  out.anda = Math.hypot(p.x - x0, p.z - z0);
  let wallOk = true;
  for (let k = 0; k < 4; k++) { G.input.x = [1, -1, 0, 0][k]; G.input.z = [0, 0, 1, -1][k]; sim(6); if (!G.cellFree(p.x, p.z) || !G.cellFree(p.x + 0.3, p.z) || !G.cellFree(p.x - 0.3, p.z)) wallOk = false; }
  G.input.x = G.input.z = 0;
  // cámara en un pasillo hondo: nunca dentro de la roca y sin agujerear muros si ve al viajero
  {
    const { index, inWorld, N, O } = await import('/estilo/mundo.js');
    const x1 = p.x, z1 = p.z;
    let cell = null;
    for (let z = -O + 2; z < O - 2 && !cell; z++) for (let x = -O + 2; x < O - 2; x++) {
      const c = index(x, z);
      const hi = (i, j) => !W.floor[index(i, j)] && W.top[index(i, j)] > 3.5, fl = (i, j) => W.floor[index(i, j)];
      // pasillo de 2 m entre muros altos, en cualquiera de los dos sentidos
      if (fl(x, z) && Math.abs(x) + Math.abs(z) > 30 && ((hi(x - 1, z) && fl(x + 1, z) && hi(x + 2, z) && fl(x, z + 1) && fl(x, z - 1)) || (hi(x, z - 1) && fl(x, z + 1) && hi(x, z + 2) && fl(x + 1, z) && fl(x - 1, z)))) { cell = [x + 1, z + 1]; break; }
    }
    const cm = { pasillo: cell };
    if (cell) {
      Object.assign(p, { x: cell[0], z: cell[1], y: W.ground(cell[0], cell[1]), mv: null, angle: 0 });
      lab.C.recenter(p); lab.C.snap();
      for (let i = 0; i < 90; i++) lab.C.update(1 / 30, p, {});
      const cp = lab.cam.position, cc = inWorld(cp.x, cp.z) ? index(cp.x, cp.z) : -1;
      cm.dentro = cc < 0 || cp.y < W.top[cc] - 0.05;
      cm.cut = +lab.C.cut.toFixed(2);
    }
    out.camara = cm;
    Object.assign(p, { x: x1, z: z1, y: W.ground(x1, z1), mv: null });
    lab.C.recenter(p); lab.C.snap();
  }
  out.muros = wallOk;
  // criaturas: manada de lobos
  const wolves = G.enemies.filter((e) => e.type === 'lobo' && e.hp > 0);
  const wolf = wolves.find((w) => !G.enemies.some((o) => o !== w && o.hp > 0 && !o.B.calm && !o.B.dummy && !(o.group && o.group === w.group) && Math.hypot(o.x - w.x, o.z - w.z) < 12)) || wolves[0];
  const pack = G.enemies.filter((o) => o === wolf || (o.group && o.group === wolf.group));
  place(wolf.x, wolf.z, 3); p.hp = G.stats.hpMax;
  sim(40, () => { const t = pack.find((o) => o.hp > 0); if (!t) return; p.angle = Math.atan2(t.x - p.x, t.z - p.z); const far = dist(t) > 2; G.input.x = far ? Math.sin(p.angle) : 0; G.input.z = far ? Math.cos(p.angle) : 0; if (t.warn && !t.warn.hit && t.warn.end - G.t < 0.2) G.action('dodge'); else if (!p.atk) G.action('attack'); });
  G.input.x = G.input.z = 0;
  out.lobos = { manada: pack.length, muertos: pack.filter((o) => o.hp <= 0).length, vida: Math.round(p.hp), xp: S.xp };
  // minijefe: el capitán (humano con combos)
  const cap = G.enemies.find((e) => e.type === 'capitan'); place(cap.x, cap.z, 4); p.hp = 9999; const s0 = S.sellos;
  sim(120, () => { if (cap.hp <= 0) return; p.hp = Math.max(p.hp, 400); p.angle = Math.atan2(cap.x - p.x, cap.z - p.z); const far = dist(cap) > 2.2; G.input.x = far ? Math.sin(p.angle) : 0; G.input.z = far ? Math.cos(p.angle) : 0; if (cap.warn && !cap.warn.hit && cap.warn.end - G.t < 0.2) G.action('dodge'); else if (!p.atk) G.action('attack'); });
  G.input.x = G.input.z = 0;
  out.capitan = { muerto: cap.hp <= 0, sello: S.sellos - s0, recompensa: G.owned.has('espada_cruel') };
  // guardián Urd con fases e invocaciones
  let spawned = 0; const os = G.onSpawn; G.onSpawn = (e) => { spawned++; os(e); };
  const urd = G.enemies.find((e) => e.id === 'urd'); place(urd.x, urd.z, 5); const ph = new Set(); let exposed = 0;
  sim(300, () => { if (urd.hp <= 0) return; p.hp = Math.max(p.hp, 600); ph.add(urd.phase); if (urd.exposed > 0) exposed++; p.angle = Math.atan2(urd.x - p.x, urd.z - p.z); const far = dist(urd) > 3; G.input.x = far ? Math.sin(p.angle) : 0; G.input.z = far ? Math.cos(p.angle) : 0; if (urd.warn && !urd.warn.hit && urd.warn.end - G.t < 0.25) G.action('dodge'); else if (!p.atk) G.action('attack'); });
  G.input.x = G.input.z = 0; G.onSpawn = os;
  out.urd = { muerto: urd.hp <= 0, fases: [...ph], invocados: spawned, ventanas: exposed > 0, recompensa: G.owned.has('aguja_alba') };
  const cu = W.chests.find((c) => c.id === 'c-urd'); place(cu.x, cu.z, 1.3); G.action('use');
  out.relicario = G.opened.has('c-urd') && G.owned.has('egida_custodio');
  p.hp = G.stats.hpMax;
  // cofre normal
  const ch = W.chests.find((c) => !G.opened.has(c.id) && !c.loot.includes('reward:urd')); place(ch.x, ch.z, 1.3); const f0 = S.fichas; G.action('use');
  out.cofre = { abierto: G.opened.has(ch.id), fichas: S.fichas - f0 };
  // secretos y puerta de los sellos
  const ds = W.doors.find((d) => d.kind === 'sellos'); place((ds.x0 + ds.x1) / 2, (ds.z0 + ds.z1) / 2, 2.2); G.action('use');
  out.sellosConUno = W.opened.has(ds.id);
  S.sellos = 3;
  for (const d of W.doors) { place((d.x0 + d.x1) / 2, (d.z0 + d.z1) / 2, d.secret ? 1.5 : 2.2); G.action('use'); }
  out.puertas = W.doors.map((d) => d.id + ':' + W.opened.has(d.id)).join(' ');
  // parkour: salto, saltar una caja, agacharse
  const low = W.colliders.find((c) => c.y1 - c.y0 > 0.5 && c.y1 - c.y0 < 1.0 && c.x1 - c.x0 > 0.6 && c.z1 - c.z0 > 0.6);
  place((low.x0 + low.x1) / 2, low.z0 - 0.55, 0); p.angle = 0; G.action('jump'); sim(1);
  out.parkour = { encima: p.y > low.y1 - 0.1, y: +p.y.toFixed(2) };
  G.action('crouch'); out.agachado = p.crouch; G.action('crouch');
  // descanso de noche junto a la hogata
  const h = W.things.find((t) => t.k === 'hogata'); S.hour = 0.92; const day0 = S.day; place(h.x, h.z + 4.4, 0); G.action('use');
  out.descanso = { dias: S.day - day0, sentado: !!p.resting }; G.action('use');
  // equipo combinable y armería
  G.equip('casco_cuero'); out.combinado = p.armor.head === 'casco_cuero' && p.armor.torso === 'arnes_estuario'; G.equip('yelmo_pleamar');
  // muerte: vuelve a la hogata
  const fz = S.fichas; place(h.x + 12, h.z + 12, 0); p.hp = 3; G.hurt(20);
  out.muerte = { casa: Math.hypot(p.x - h.x, p.z - h.z) < 7, perdidas: fz - S.fichas };
  // tienda: botica prepara un tónico con hierbas
  S.mats.hierbas = 4; const t0 = S.tonicos; lab.U.openShop('botica', W.things.find((t) => t.sid === 'botica'));
  document.querySelector('#panel [data-do="tonico|craft"]').click(); lab.U.close();
  out.botica = S.tonicos - t0;
  // armería avanzada: compra y viste un conjunto
  S.fichas += 400; lab.U.openShop('armeria', W.things.find((t) => t.sid === 'armeria'));
  document.querySelector('#panel [data-do="tab|avanzado"]').click();
  document.querySelector('#panel [data-do^="buy|"]').click();
  document.querySelector('#panel [data-do^="set|"]').click(); lab.U.close();
  out.armeria = p.armor.torso;
  for (const id of ['casco_alba', 'peto_alba', 'guantes_alba', 'pantalon_alba', 'botas_alba']) G.equip(id);
  p.x = h.x + 1; p.z = h.z + 6; p.y = W.ground(p.x, p.z);
  S.fichas = 777;
  G.save();
  out.guardado = JSON.parse(localStorage.getItem('mr_estilo_v1')).slots[0]?.fichas;
  return out;
});
console.log(JSON.stringify(r));
check('Área: oficios, maniquíes y talleres', r.area.npcs === 4 && r.area.maniquis >= 2 && r.area.tiendas === 5, JSON.stringify(r.area));
check('Equipo inicial: conjunto élite del Estuario, Velaria y Égida de Pleamar', r.area.arma === 'velaria' && r.area.escudo === 'egida_pleamar' && Object.values(r.area.equipo).join() === 'yelmo_pleamar,arnes_estuario,guanteletes_estuario,quijotes_estuario,escarpes_estuario', JSON.stringify(r.area.equipo));
check('Arsenal élite visible: arnés por piezas, yelmo y escudo; cuerpo base oculto', r.elite.piezas >= 12 && r.elite.yelmo === 1 && r.elite.caraTapada && !r.elite.cuerpo && r.elite.escudo, JSON.stringify(r.elite));
check('Élite: sin yelmo vuelve la cara; defensa por debajo del tope (no invulnerable)', r.elite.sinYelmo.yelmo === 0 && r.elite.sinYelmo.cara && r.elite.red < 0.62, JSON.stringify(r.elite.sinYelmo) + ' defensa ' + r.elite.red);
check('Movimiento', r.anda > 2, r.anda.toFixed(2) + ' m en 1 s');
check('Colisiones: no se atraviesan muros', r.muros);
check('Cámara: en un pasillo hondo no entra en la roca ni agujerea muros', r.camara.pasillo && !r.camara.dentro && r.camara.cut < 0.1, JSON.stringify(r.camara));
check('Criaturas: manada de lobos', r.lobos.muertos === r.lobos.manada && r.lobos.vida > 0, JSON.stringify(r.lobos));
check('Minijefe: capitán, sello y recompensa', r.capitan.muerto && r.capitan.sello === 1 && r.capitan.recompensa, JSON.stringify(r.capitan));
check('Guardián: fases, invocaciones, ventanas y recompensa', r.urd.muerto && r.urd.fases.includes(3) && r.urd.invocados > 0 && r.urd.ventanas && r.urd.recompensa, JSON.stringify(r.urd));
check('Relicario del guardián', r.relicario);
check('Cofre', r.cofre.abierto && r.cofre.fichas > 0, JSON.stringify(r.cofre));
check('Puerta de los sellos cerrada con un solo sello', r.sellosConUno === false);
check('Puertas y pasadizos secretos', !/false/.test(r.puertas), r.puertas);
check('Parkour: saltar a una caja', r.parkour.encima, JSON.stringify(r.parkour));
check('Agacharse', r.agachado);
check('Descanso nocturno sentado', r.descanso.dias === 1 && r.descanso.sentado);
check('Armadura combinable por piezas', r.combinado);
check('Muerte: regreso a la hogata', r.muerte.casa && r.muerte.perdidas > 0, JSON.stringify(r.muerte));
check('Botica: tónico preparado', r.botica === 1);
check('Armería: conjunto avanzado comprado y puesto', /hueso|guerrero|antiguo|alpha/.test(r.armeria), r.armeria);
check('Guardado en la ranura propia', r.guardado === 777);

// 3 · independencia de partidas y continuar
const after = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
// maze_adapt_v1 es la memoria de resolución dinámica del original (src/render3d.js), no una partida:
// el original la escribe a destiempo según los fps del equipo, así que no cuenta como cambio.
const NO_PARTIDA = /^maze_adapt_v1$/;
const changed = Object.keys(snap).filter((k) => after[k] !== snap[k] && !NO_PARTIDA.test(k));
check('Partidas originales intactas', changed.length === 0, changed.join(', ') || Object.keys(snap).length + ' claves iguales');
const added = Object.keys(after).filter((k) => !(k in snap) && !NO_PARTIDA.test(k));
check('Sólo se añade mr_estilo_v1', added.join() === 'mr_estilo_v1', added.join());
await page.goto(`${BASE}/estilo.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForSelector('#partidas [data-go="0"]');
await page.click('#partidas [data-go="0"]');
await page.waitForFunction(() => window.lab && lab.G && document.querySelector('#carga').hidden, { timeout: 300000 });
const cont = await page.evaluate(() => ({ fichas: lab.G.S.fichas, urd: lab.G.killed.has('urd'), puertas: [...lab.W.opened].length, cofre: lab.G.opened.has('c-urd'), armas: lab.G.owned.has('aguja_alba') }));
check('Continuar restaura la partida', cont.fichas === 777 && cont.urd && cont.puertas === 3 && cont.cofre && cont.armas, JSON.stringify(cont));
// 4 · volver al menú principal
await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.evaluate(() => { lab.U.close(); document.querySelector('[data-ui="menu"]').click(); document.querySelector('#panel [data-do="quit"]').click(); })]);
check('Volver al menú principal', /index\.html/.test(page.url()), page.url());
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 60000 });
const back = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
check('Original intacta tras volver', Object.keys(snap).every((k) => back[k] === snap[k] || /mr_run_|natura|settings|ajustes/i.test(k)));
check('Sin errores de página', errors.length === 0, errors.slice(0, 5).join(' | '));
console.log(`\n${ok} correctas, ${fail} fallos`);
await browser.close();
process.exit(fail ? 1 : 0);
