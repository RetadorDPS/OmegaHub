/* Misión 5B — Pruebas de parkour, supervivencia y mapa interactivo.
   Navegador real (Chrome sin GPU) con el juego cargado; la física del
   jugador se avanza a mano con pasos fijos de 1/30 s (la prueba no depende
   de los FPS de la máquina). Cubre los puntos 1–25, 28 y 29 de la lista
   obligatoria (M5B §34); 26 = tools/test-oldsave.mjs, 27 = tools/test-coop.mjs,
   30–32 = build-single / test-singlefile / flujo de la APK.
   Uso: node tools/test-parkour.mjs   (servidor en :8010, o PORT=…) */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
mkdirSync('docs/fase5/m5b', { recursive: true });

const PORT = process.env.PORT || 8010;
const URL = `http://localhost:${PORT}/index.html`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0, oks = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (ok) oks++; else fails++; };

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 900, height: 420, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });

await page.goto(URL + `?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForNavigation({ waitUntil: 'load', timeout: 4000 }).catch(() => {});
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 20000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Parkour');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });   // M14.1: la partida espera al protagonista (hasta 9 s)
await page.evaluate(() => window.__maze.game.skipIntro(true));
await wait(400);

// ---------------- utilidades dentro de la página ----------------
await page.evaluate(() => {
  const g = window.__maze.game;
  window.__realUpdate = g.update;
  g.update = function () {};                 // la simulación la llevamos nosotros
  g.renderer.setCameraMode('third');
  const H = window.__pk = {};
  H.reset = (x, y, dir, f = 0) => {
    const p = g.player;
    p.x = x; p.y = y; p.floor = f; p.dir = dir; p.body = dir; p.z = 0; p.vz = 0; p.crouch = false; p.resting = null;
    p.mv.st = 'ground'; p.mv.t = 0; p.mv.landT = 0; p.mv.buf = 0; p.mv.cd = 0; p.mv.act = null; p.pitch = 0;
    p.stamina = p.maxStamina; p.health = p.maxHealth; p.exhausted = false; p.graceT = 0; p.dodge = null; p.atk = null;
    g.input.moveX = 0; g.input.moveY = 0; g.input.run = false; g.input.runToggle = false;
    for (const k in g.input.press) g.input.press[k] = false;
  };
  H.step = (n, o = {}) => {
    const p = g.player, inp = g.input, log = [];
    for (let i = 0; i < n; i++) {
      const top = o.stopOnTop && p.mv.st === 'ground' && (p.z || 0) > 0.5;
      inp.moveX = top ? 0 : o.mx || 0; inp.moveY = top ? 0 : o.my || 0; inp.run = !!o.run;
      if (o.jumpAt === i) inp.press.jump = true;
      if (o.crouchAt === i) inp.press.crouch = true;
      inp.keys.clear();
      p.update(1 / 30, inp, g);
      g.time += 1 / 30;
      if (o.log) log.push(`${p.mv.st}:${(p.z || 0).toFixed(2)}`);
    }
    return log;
  };
  // un sitio libre delante de un rasgo para la acción pedida
  H.spot = (act, filter) => {
    const w = g.world, L = w.pk, p = g.player;
    const free = (x, y, z) => { const prev = w.pkCtx; w.pkCtx = { who: 'player', z, crouch: false }; const ok = !w.circleBlocked(0, x, y, p.radius); w.pkCtx = prev; return ok; };
    for (const ft of L.feats) {
      if (ft.f !== 0 || (filter && !filter(ft))) continue;
      const cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2;
      for (const [nx, ny] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const x = nx ? (nx < 0 ? ft.x0 - 0.9 : ft.x1 + 0.9) : cx, y = ny ? (ny < 0 ? ft.y0 - 0.9 : ft.y1 + 0.9) : cy;
        if (!free(x, y, 0) || L.groundAt(0, x, y, 0) > 0.05) continue;
        const r = L.probe(0, x, y, -nx, -ny, 0, free);
        if (r && r.act === act) return { x, y, dir: Math.atan2(-ny, -nx), h: ft.h, id: ft.id, k: ft.k, style: ft.style };
      }
    }
    return null;
  };
});

// ---------------- 1. salto ----------------
const jump = await page.evaluate(() => {
  const g = window.__maze.game, H = window.__pk, p = g.player, cf = g.world.decor.campfire;
  H.reset(cf.x + 6, cf.y + 6, 0);
  const s0 = p.stamina;
  const log = H.step(1, { jumpAt: 0, log: true });
  const cost = +(s0 - p.stamina).toFixed(1);
  log.push(...H.step(29, { log: true }));
  const peak = Math.max(...log.map((s) => +s.split(':')[1]));
  // M7A: la semilla es la fecha y a 6 m de la fogata puede haber algo sólido
  // delante (el 12-12-2026, a 1,5 m): se busca una pista libre de 6 m hacia +x
  const w = g.world, lineFree = (x, y) => { const prev = w.pkCtx; w.pkCtx = { who: 'player', z: 0, crouch: false }; let ok = true; for (let d = 0; d <= 6 && ok; d += 0.25) ok = !w.circleBlocked(0, x + d, y, p.radius + 0.1) && !(w.pk?.groundAt?.(0, x + d, y, 0) > 0.05); w.pkCtx = prev; return ok; };
  let rx = cf.x + 6, ry = cf.y + 6;
  for (const [ox, oy] of [[6, 6], [6, -6], [-12, 6], [-12, -6], [6, 0], [-12, 0], [0, 6], [0, -6], [6, 9], [6, -9]]) if (lineFree(cf.x + ox, cf.y + oy)) { rx = cf.x + ox; ry = cf.y + oy; break; }
  H.reset(rx, ry, 0);
  const x0 = p.x;
  H.step(8, { my: -1 });
  const log2 = H.step(30, { my: -1, jumpAt: 0, log: true });
  const peak2 = Math.max(...log2.map((s) => +s.split(':')[1]));
  return { peak, peak2, cost, dx: +(p.x - x0).toFixed(2), end: p.mv.st, z: p.z };
});
t('1. Salto desde reposo (sube y vuelve al suelo)', jump.peak > 0.45 && jump.peak < 1 && jump.end === 'ground', JSON.stringify(jump));
t('1. Salto en movimiento (avanza en el aire)', jump.peak2 > 0.45 && jump.dx > 2, JSON.stringify(jump));

// ---------------- 2/9. aterrizajes y caídas ----------------
const falls = await page.evaluate(() => {
  const g = window.__maze.game, H = window.__pk, p = g.player, cf = g.world.decor.campfire;
  const out = {};
  for (const h of [0.5, 1.2, 2.5, 4.5, 8]) {
    H.reset(cf.x + 6, cf.y + 6, 0);
    p.z = h; p.mv.st = 'air'; p.mv.peak = h; p.vz = 0;
    const h0 = p.health;
    H.step(45);
    out[h] = { dmg: +(h0 - p.health).toFixed(1), st: p.mv.st, landT: +(p.mv.landT || 0).toFixed(2), anim: p.mv.anim };
  }
  // rodar: con impulso, la mitad
  H.reset(cf.x + 6, cf.y + 6, 0);
  H.step(10, { my: -1, run: true });
  p.z = 4.5; p.mv.st = 'air'; p.mv.peak = 4.5; p.vz = 0;
  const h0 = p.health;
  H.step(45, { my: -1, run: true });
  out.roll = { dmg: +(h0 - p.health).toFixed(1), anim: p.mv.anim };
  return out;
});
t('2. Aterrizaje: suave sin efecto y medio con frenada breve', falls[0.5].dmg === 0 && falls[1.2].dmg === 0 && falls[1.2].anim === 'land', JSON.stringify(falls));
t('9. Caídas: 2,5 m frena sin daño; 4,5 m y 8 m hacen daño creciente', falls[2.5].dmg === 0 && falls[4.5].dmg > 0 && falls[8].dmg > falls[4.5].dmg * 2, JSON.stringify(falls));
t('9. Caída corriendo: rueda y amortigua (la mitad)', falls.roll.anim === 'roll' && falls.roll.dmg > 0 && falls.roll.dmg < falls[4.5].dmg * 0.65, JSON.stringify(falls.roll));

// ---------------- 3/4. agacharse, techos bajos y pasos bajos ----------------
const crawl = await page.evaluate(() => {
  const g = window.__maze.game, H = window.__pk, p = g.player, w = g.world, L = w.pk;
  const ft = L.feats.find((f) => f.f === 0 && f.k === 'crawl' && Math.min(f.x1 - f.x0, f.y1 - f.y0) > 1.6);
  if (!ft) return null;
  const long = ft.x1 - ft.x0 >= ft.y1 - ft.y0;
  // por el lado corto: entra por uno y sale por el otro
  const cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2;
  const sx = long ? ft.x0 - 1.0 : cx, sy = long ? cy : ft.y0 - 1.0, dir = long ? 0 : Math.PI / 2;
  // C0: andando de pie hacia el paso bajo, el corredor se agacha SOLO antes
  // de tocar la losa (ninguna parte del cuerpo de pie dentro de la piedra),
  // lo cruza y se incorpora al salir
  const boxD = () => Math.hypot(p.x - Math.max(ft.x0, Math.min(ft.x1, p.x)), p.y - Math.max(ft.y0, Math.min(ft.y1, p.y)));
  H.reset(sx, sy, dir);
  let minStand = 9, crouchAt = null;
  for (let i = 0; i < 160; i++) {
    H.step(1, { my: -1 });
    if (!p.crouch) minStand = Math.min(minStand, boxD());
    else if (crouchAt === null) crouchAt = +boxD().toFixed(2);
    if (long ? p.x > ft.x1 + 1.2 : p.y > ft.y1 + 1.2) break;
  }
  const standing = { minStandDist: +minStand.toFixed(2), crouchAt, autoThrough: long ? p.x > ft.x1 : p.y > ft.y1, autoUp: !p.crouch,
    inside: minStand < 0.27 };
  H.reset(sx, sy, dir);
  H.step(1, { crouchAt: 0 }); g.toggleCrouch();   // el juego lo hace en update; aquí directo
  const crouched = p.crouch;
  H.step(30, { my: -1 });
  const inside = p.x > ft.x0 + 0.2 && p.x < ft.x1 - 0.2 && p.y > ft.y0 + 0.2 && p.y < ft.y1 - 0.2;
  // dentro: no puede levantarse
  const toasts = []; const ot = g.toast; g.toast = (m) => toasts.push(m);
  g.toggleCrouch(); const stillCrouched = p.crouch;
  g.toast = ot;
  H.step(80, { my: -1 });
  const through = long ? p.x > ft.x1 : p.y > ft.y1;
  g.toggleCrouch();
  return { style: ft.style, standing, standingBlocked: !standing.inside, crouched, inside, stillCrouched, toast: toasts[0], through, upAfter: !p.crouch };
});
t('3. Agacharse y levantarse (y no levantarse bajo un techo bajo)', crawl && crawl.crouched && crawl.stillCrouched && crawl.upAfter, JSON.stringify(crawl));
t('4. Paso bajo: de pie no se entra; agachado se atraviesa', crawl && crawl.standingBlocked && crawl.inside && crawl.through, JSON.stringify(crawl));
t('4. C0: se agacha solo antes de tocar la losa, la cruza y se incorpora', crawl && crawl.standing.crouchAt !== null && crawl.standing.crouchAt > 0.2 && crawl.standing.autoThrough && crawl.standing.autoUp, JSON.stringify(crawl?.standing));

// ---------------- 5/6/7/8. superar, escalar, agarrarse, subir ----------------
const acts = await page.evaluate(() => {
  const g = window.__maze.game, H = window.__pk, p = g.player;
  const out = {};
  for (const act of ['vault', 'mantle', 'hang', 'climb']) {
    const s = H.spot(act);
    if (!s) { out[act] = null; continue; }
    H.reset(s.x, s.y, s.dir);
    const s0 = p.stamina;
    const first = H.step(2, { my: -1, jumpAt: 0, log: true });
    const cost = Math.round(s0 - p.stamina);
    const log = first.concat(H.step(act === 'climb' ? 200 : 80, { my: -1, log: true, stopOnTop: true }));
    const states = [...new Set(log.map((x) => x.split(':')[0]))];
    out[act] = { style: s.style, h: s.h, states: states.join('>'), z: +p.z.toFixed(2), st: p.mv.st, cost, crossed: Math.hypot(p.x - s.x, p.y - s.y).toFixed(1) };
  }
  return out;
});
t('5. Superar un muro bajo (vault: lo cruza y queda al otro lado, en el suelo)', acts.vault && acts.vault.states.includes('vault') && acts.vault.z < 0.1 && +acts.vault.crossed > 1.6, JSON.stringify(acts.vault));
t('8. Subir a una plataforma (mantle: acaba encima)', acts.mantle && acts.mantle.states.includes('mantle') && Math.abs(acts.mantle.z - acts.mantle.h) < 0.1, JSON.stringify(acts.mantle));
t('7. Agarre de bordes (hang → subir el borde: acaba encima)', acts.hang && acts.hang.states.includes('hang') && acts.hang.states.includes('ledgeUp') && Math.abs(acts.hang.z - acts.hang.h) < 0.1, JSON.stringify(acts.hang));
t('6. Escalada (cara escalable: trepa y corona)', acts.climb && acts.climb.states.includes('climb') && Math.abs(acts.climb.z - acts.climb.h) < 0.15, JSON.stringify(acts.climb));

// solo se escala lo marcado: muros del laberinto y caras sin asideros no
const noClimb = await page.evaluate(() => {
  const g = window.__maze.game, H = window.__pk, p = g.player, w = g.world, L = w.pk;
  // un muro monumental: andar contra él y saltar
  const cf = w.decor.campfire; let res = null;
  for (let a = 0; a < 16 && !res; a++) {
    const dx = Math.cos(a / 16 * Math.PI * 2), dy = Math.sin(a / 16 * Math.PI * 2);
    for (let d = 2; d < 60; d += 0.5) { const x = cf.x + dx * d, y = cf.y + dy * d; if (w.isBlocked(0, Math.floor(x), Math.floor(y), true)) { res = { x: cf.x + dx * (d - 1.2), y: cf.y + dy * (d - 1.2), dir: Math.atan2(dy, dx) }; break; } }
  }
  H.reset(res.x, res.y, res.dir);
  const log = H.step(60, { my: -1, jumpAt: 3, log: true });
  const maxZ = Math.max(...log.map((s) => +s.split(':')[1]));
  // cara alta SIN asideros
  let face = null;
  for (const ft of L.feats) {
    if (ft.h < 2.6 || ft.k !== 'plat' || ft.climb === 15) continue;
    const sides = [[1, 0, -1], [4, 0, 1], [8, -1, 0], [2, 1, 0]].filter(([b]) => !(ft.climb & b));
    if (sides.length) { face = { ft, s: sides[0] }; break; }
  }
  let faceRes = null;
  if (face) {
    const { ft, s } = face; const [, nx, ny] = s; const cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2;
    const x = nx ? (nx < 0 ? ft.x0 - 0.9 : ft.x1 + 0.9) : cx, y = ny ? (ny < 0 ? ft.y0 - 0.9 : ft.y1 + 0.9) : cy;
    H.reset(x, y, Math.atan2(-ny, -nx));
    const lg = H.step(60, { my: -1, jumpAt: 2, log: true });
    faceRes = { states: [...new Set(lg.map((q) => q.split(':')[0]))].join('>'), maxZ: Math.max(...lg.map((q) => +q.split(':')[1])), h: ft.h, style: ft.style };
  }
  return { wallMaxZ: maxZ, face: faceRes };
});
t('13. No se escala lo no autorizado (muros del laberinto, caras sin asideros)', noClimb.wallMaxZ < 1 && (!noClimb.face || (!noClimb.face.states.includes('climb') && noClimb.face.maxZ < 1)), JSON.stringify(noClimb));

// ---------------- 10. aguante ----------------
const stam = await page.evaluate(() => {
  const g = window.__maze.game, H = window.__pk, p = g.player;
  const s = H.spot('climb');
  H.reset(s.x, s.y, s.dir);
  p.stamina = 14;
  const log = H.step(260, { my: -1, jumpAt: 0, log: true });
  const states = [...new Set(log.map((x) => x.split(':')[0]))];
  // salto cansado: más bajo
  const cf = g.world.decor.campfire;
  H.reset(cf.x + 6, cf.y + 6, 0); p.stamina = 2;
  const lj = H.step(30, { jumpAt: 0, log: true });
  return { states: states.join('>'), endZ: +p.z.toFixed(2), tiredPeak: Math.max(...lj.map((q) => +q.split(':')[1])) };
});
t('10. Consumo de aguante: saltar cuesta; sin aguante te sueltas de la pared', jump.cost >= 5 && stam.states.includes('climb') && (stam.states.includes('air') || stam.endZ < 0.2), JSON.stringify({ cost: jump.cost, ...stam }));
t('10. Agotado, el salto es más corto', stam.tiredPeak < jump.peak * 0.85, JSON.stringify(stam));

// ---------------- 11/12. animaciones y armas ----------------
const anim = await page.evaluate(async () => {
  const g = window.__maze.game, H = window.__pk, p = g.player;
  const A = await import('./src/actor3d.js');
  // los clips existen en la biblioteca cargada
  let act = null; g.renderer.charGroup.traverse((o) => { if (o.userData?.actor && o.userData.actions) act = o.userData; });
  const names = act ? ['Jump_Start', 'Jump_Loop', 'Jump_Land', 'NinjaJump_Start', 'ClimbUp_1m_RM', 'Roll', 'Sitting_Enter', 'Sitting_Idle_Loop', 'Sitting_Exit'].filter((n) => act.act(n)) : [];
  const need = ['Jump_Start', 'Jump_Loop', 'Jump_Land', 'NinjaJump_Start', 'ClimbUp_1m_RM', 'Roll', 'Sitting_Enter', 'Sitting_Idle_Loop', 'Sitting_Exit'];
  // secuencia de una escalada: clips que pide
  const s = H.spot('hang');
  H.reset(s.x, s.y, s.dir);
  const clips = [];
  for (let i = 0; i < 80; i++) { H.step(1, { my: -1, jumpAt: i === 0 ? 0 : -1 }); const sc = A.scriptPose(p, {}); if (sc && clips[clips.length - 1] !== sc.clip) clips.push(sc.clip); }
  // arma durante la acción
  H.reset(s.x, s.y, s.dir);
  p.weapons = [...new Set([...(p.weapons || []), 'machete'])]; p.weapon = 'machete';
  H.step(4, { my: -1, jumpAt: 0 });
  const st = p.mv.st;
  g.input.press.attack = true; g.combat.update(1 / 30);
  const atkDuring = !!p.atk;
  g.renderer.setCameraMode('third'); g.renderer.render(g);
  let parentName = null;
  if (act) { const wpn = act.weapons?.machete; parentName = wpn?.parent === act.sockets?.machete ? 'mano' : wpn?.parent === act.stows?.machete ? 'vaina' : String(wpn?.parent?.name); }
  g.renderer.setCameraMode('third');
  return { have: need.filter((n) => names.includes(n)).length, need: need.length, clips: clips.join('>'), st, atkDuring, parentName };
});
t('11. Transiciones: clips de salto, superar, trepar, rodar y sentarse cargados', anim.have === anim.need, JSON.stringify(anim));
t('11. Una subida pide su secuencia de clips (agarre → subir)', /ClimbUp_1m_RM/.test(anim.clips), anim.clips);
t('12. Armas: trepando no se ataca y el arma va a su vaina', !anim.atkDuring && ['hang', 'mantle', 'ledgeUp'].includes(anim.st) && (anim.parentName === 'vaina' || anim.parentName === null), JSON.stringify(anim));

// ---------------- 13/14. colisiones por criatura y rutas alternativas ----------------
const coll = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, L = w.pk;
  const low = L.feats.find((f) => f.f === 0 && f.k === 'low' && f.site && f.style !== 'crate');
  const crawl = L.feats.find((f) => f.f === 0 && f.k === 'crawl');
  const plat = L.feats.find((f) => f.f === 0 && f.k === 'plat' && f.h > 2);
  const c = (f) => ({ x: (f.x0 + f.x1) / 2, y: (f.y0 + f.y1) / 2 });
  const blk = (ctx, f) => { const q = c(f); const prev = w.pkCtx; w.pkCtx = ctx; const b = w.circleBlocked(0, q.x, q.y, 0.9); w.pkCtx = prev; return b; };
  const out = {
    lowComun: blk({ who: 'griever', v: 'comun' }, low), lowBruto: blk({ who: 'griever', v: 'bruto' }, low),
    crawlComun: blk({ who: 'griever', v: 'comun' }, crawl), crawlBruto: blk({ who: 'griever', v: 'bruto' }, crawl), crawlEsc: blk({ who: 'griever', v: 'escupidor' }, crawl),
    platComun: blk({ who: 'griever', v: 'comun' }, plat), platNpc: blk({ who: 'npc' }, plat),
    playerPlat: blk({ who: 'player', z: 0 }, plat), playerOnTop: blk({ who: 'player', z: plat.h }, plat),
  };
  // rutas: obstáculos de pasillo por bioma (los Brutos no los cruzan)
  const across = {};
  for (const ft of L.feats) if ((ft.k === 'low' || ft.k === 'crawl') && ft.b) across[ft.b] = (across[ft.b] || 0) + 1;
  out.across = across;
  return out;
});
t('13. Colisiones: el jugador choca con una plataforma y camina por encima', coll.playerPlat && !coll.playerOnTop, JSON.stringify(coll));
t('13. Cada criatura según su cuerpo: el común salta lo bajo, el Bruto no; nadie atraviesa una plataforma', !coll.lowComun && coll.lowBruto && coll.crawlBruto && coll.crawlEsc && coll.platComun && coll.platNpc, JSON.stringify(coll));
t('14. Rutas alternativas: obstáculos de pasillo en los biomas (escapatoria del Bruto)', Object.keys(coll.across).length >= 4, JSON.stringify(coll.across));

// ---------------- 15. exploración vertical ----------------
const vert = await page.evaluate(() => {
  const g = window.__maze.game, H = window.__pk, p = g.player, L = g.world.pk;
  const high = L.caches.filter((c) => c.z > 1.5).length, hidden = L.caches.filter((c) => c.hidden).length;
  const c = L.caches.find((q) => q.z > 1.5 && q.f === 0);
  H.reset(c.x + 0.5, c.y, 0);   // al pie (z = 0): no llega
  const below = g.pk.cacheNear(p);
  p.z = c.z;
  const at = g.pk.cacheNear(p);
  const coins0 = p.coins, inv0 = p.inv.length, xp0 = g.progress.xp;
  const opened = g.pk.openCache(c), again = g.pk.openCache(c);
  // mirador
  const lk = L.lookouts.find((q) => q.f === 0);
  const seen0 = g.minimap.seen[0].reduce((a, b) => a + b, 0);
  H.reset(lk.x, lk.y, 0); p.z = lk.z;
  g.pk.update(1 / 30);
  const seen1 = g.minimap.seen[0].reduce((a, b) => a + b, 0);
  return { caches: L.caches.length, high, hidden, below: !!below, at: !!at, opened, again, gain: (p.coins - coins0) + (p.inv.length - inv0) + (g.progress.xp - xp0), looks: L.lookouts.length, revealed: seen1 - seen0 };
});
t('15. Exploración vertical: cofres en alto (sólo se abren subiendo; una vez)', vert.high >= 8 && !vert.below && vert.at && vert.opened && !vert.again && vert.gain > 0, JSON.stringify(vert));
t('15. Miradores: desde arriba se cartografía lejos (sólo lo que se ve)', vert.looks >= 3 && vert.revealed > 400, JSON.stringify(vert));

// ---------------- 16/17. refugios y descanso ----------------
const ref = await page.evaluate(() => {
  const g = window.__maze.game, H = window.__pk, p = g.player, w = g.world, L = w.pk;
  const rf = L.refuges.find((q) => q.f === 0);
  const biomes = new Set(L.refuges.map((q) => w.biomeAt?.(q.f, q.x, q.y)));
  // un Griever persiguiéndote: dentro del refugio te deja
  H.reset(rf.x, rf.y, 0);
  const gr = g.grievers.find((q) => !q.dead && q.variant === 'comun');
  const s0 = { x: gr.x, y: gr.y, floor: gr.floor, state: gr.state, dormant: gr.dormant };
  gr.x = rf.x + 9; gr.y = rf.y; gr.floor = 0; gr.dormant = false; gr.state = 1; gr.alertTimer = 10; gr.atk = null;
  const real = window.__realUpdate;
  for (let i = 0; i < 20; i++) gr.update(1 / 30, g);
  const chaseInRefuge = gr.state === 1;
  const rAt = !!g.wx.refugeAt(0, rf.x, rf.y);
  // descanso junto al fuego (sin amenazas cerca)
  for (const q of g.grievers) if (Math.hypot(q.x - rf.x, q.y - rf.y) < 30 && q !== gr) { q.state = 0; }
  gr.x = s0.x; gr.y = s0.y; gr.floor = s0.floor; gr.state = 0; gr.dormant = s0.dormant;
  H.reset(rf.x + 1.5, rf.y, 0);
  p.stamina = 10; p.health = p.maxHealth * 0.5;
  const can = !!g.pk.canRest();
  const started = g.pk.startRest() && !!p.resting;
  const st0 = p.stamina, hp0 = p.health, c0 = g.cycleT;
  H.step(90);   // 3 s (aquí el reloj normal está parado: sólo cuenta el ×3 extra del fuego, desde 1,2 s)
  const regen = { st: Math.round(p.stamina - st0), hp: +(p.health - hp0).toFixed(1), clock: +(g.cycleT - c0).toFixed(1) };
  // amenaza: se levanta
  gr.x = p.x + 6; gr.y = p.y; gr.floor = 0; gr.dormant = false; gr.state = 1;
  H.step(20);
  const stoodUp = !p.resting;
  // y sin fuego no se descansa
  const cf = w.decor.campfire;
  H.reset(cf.x + 30, cf.y + 30, 0);
  const noFire = !g.pk.canRest();
  gr.x = s0.x; gr.y = s0.y; gr.floor = s0.floor; gr.state = 0; gr.dormant = s0.dormant;
  return { refuges: L.refuges.length, biomes: biomes.size, rAt, chaseInRefuge, can, started, regen, stoodUp, noFire };
});
t('16. Refugios: fogatas de corredores en varios sectores; dentro no te persiguen', ref.refuges >= 5 && ref.rAt && !ref.chaseInRefuge, JSON.stringify(ref));
t('17. Descanso en la hoguera: aguante, vida y el tiempo corre', ref.can && ref.started && ref.regen.st > 60 && ref.regen.hp > 3 && ref.regen.clock > 4, JSON.stringify(ref.regen));
t('17. Con una amenaza cerca te levantas; sin fuego no se descansa', ref.stoodUp && ref.noFire, JSON.stringify(ref));

// ---------------- 18/19. persecuciones y Bruto ----------------
const chase = await page.evaluate(async () => {
  const g = window.__maze.game, H = window.__pk, p = g.player, w = g.world;
  const R = await import('./src/rules.js');
  const out = {};
  // tope de perseguidores
  const live = g.grievers.filter((q) => !q.dead && q.floor === 0);
  const saved = live.map((q) => [q.state, q.dormant]);
  for (const q of live) q.state = 0;
  live.slice(0, 5).forEach((q) => { q.state = 1; q.dormant = false; });
  const max = (R.D_OF(g).enemy.maxAttackers || 3) + 2;
  out.max = max; out.free5 = R.chaseSlotFree(g, live[10]);
  live.slice(5, max).forEach((q) => { q.state = 1; q.dormant = false; });
  out.freeFull = R.chaseSlotFree(g, live[20]);
  live.forEach((q, i) => { q.state = saved[i][0]; q.dormant = saved[i][1]; });
  // en alto, fuera de su alcance: se cansan y se van
  const s = H.spot('mantle', (f) => f.h >= 1.6) || H.spot('hang', (f) => f.h >= 1.6);
  const plat = w.pk.feats.find((f) => f.id === s.id);
  H.reset((plat.x0 + plat.x1) / 2, (plat.y0 + plat.y1) / 2, 0); p.z = plat.h;
  const gr = g.grievers.find((q) => !q.dead && q.variant === 'comun');
  const s0 = { x: gr.x, y: gr.y, floor: gr.floor, state: gr.state, dormant: gr.dormant };
  gr.x = p.x + 2.4; gr.y = p.y; gr.floor = 0; gr.dormant = false; gr.state = 1; gr.alertTimer = 18; gr.attackCd = 0; gr.highT = 0; gr.giveUpT = 0;
  const h0 = p.health;
  let gaveUpAt = null;
  for (let i = 0; i < 30 * 12; i++) { gr.update(1 / 30, g); if (gr.atk && gr.atk.phase === 'strike') gr.atk.t += 0; if (gr.state !== 1 && gaveUpAt === null) gaveUpAt = +(i / 30).toFixed(1); }
  out.highDmg = +(h0 - p.health).toFixed(1); out.gaveUpAt = gaveUpAt; out.platH = plat.h;
  Object.assign(gr, s0);
  return out;
});
t('18. Persecuciones: como mucho maxAttackers+2 a la vez; el resto busca', chase.free5 === (5 < chase.max) && chase.freeFull === false, JSON.stringify(chase));
t('18. En alto no te alcanzan cuerpo a cuerpo y acaban dejándote', chase.highDmg === 0 && chase.gaveUpAt !== null && chase.gaveUpAt < 11, JSON.stringify(chase));

const bruto = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  const E = await import('./src/entities.js');
  const gv = g.grievers.find((q) => q.variant === 'bruto' && !q.dead) || g.grievers.find((q) => !q.dead);
  const keep = { dormant: gv.dormant, variant: gv.variant, hp: gv.hp, x: gv.x, y: gv.y, fx: gv.fx, fy: gv.fy, atk: gv.atk, crackT: gv.crackT, blocks: gv.blocks, state: gv.state, stun: gv.stun };
  gv.dormant = false; gv.variant = 'bruto'; gv.atk = null; gv.crackT = 0; gv.blocks = 0;
  gv.x = p.x + 2; gv.y = p.y; gv.fx = -1; gv.fy = 0;
  const hit = (from) => { const h0 = gv.hp = 1000; gv.atk = null; gv.takeHit(40, from.x, from.y, g.world, 0.3, 1); gv.x = p.x + 2; gv.y = p.y; gv.fx = -1; gv.fy = 0; return +(h0 - gv.hp).toFixed(1); };
  const front = [];
  for (let i = 0; i < 6; i++) front.push(hit({ x: gv.x - 2, y: gv.y }));
  gv.crackT = 0; gv.blocks = 0;
  const back = hit({ x: gv.x + 2, y: gv.y });
  gv.atk = { phase: 'recover', t: 0 }; gv.hp = 1000; gv.takeHit(40, gv.x - 2, gv.y, g.world, 0.3, 1); const recov = +(1000 - gv.hp).toFixed(1);
  Object.assign(gv, keep);
  return { hpMul: E.VARIANTS.bruto.hp, front, back, recov };
});
t('19. Bruto: vida ×1,55; de frente ×0,55 hasta que la coraza se agrieta (4 golpes)', bruto.hpMul === 1.55 && bruto.front[0] === 22 && bruto.front[3] === 22 && bruto.front[4] === 40, JSON.stringify(bruto));
t('19. Bruto: espalda ×1,25 y su recuperación ×1,6', bruto.back === 50 && bruto.recov === 64, JSON.stringify(bruto));

// ---------------- 20–23. mapa interactivo (anexo: superpuesto, sin pausa) ----------------
const cdp = await page.target().createCDPSession();
// M14: cada toque lleva la hora en que ocurre (como la pone el sistema en un móvil), según las esperas de la propia
// prueba: con el render por software el navegador tarda ~2 s en entregar cada toque, y un «toque corto» medido con el
// reloj de pared nunca lo era
let vt = Date.now() / 1000;
const touch = (type, pts) => { vt += 0.016; return cdp.send('Input.dispatchTouchEvent', { type, timestamp: vt, touchPoints: pts.map((q) => ({ x: q[0], y: q[1], id: q[2] ?? 0 })) }); };
const tWait = (ms) => { vt += ms / 1000; return wait(ms); };
// el minimapa pequeño ya no existe: el del HUD es el intermedio; un dedo en el
// joystick y otro en el minimapa abren el mapa sin soltar el joystick ni pausar
const mmBox = await page.evaluate(() => { const r = document.getElementById('minimapWrap').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, vh: innerHeight, vw: innerWidth }; });
const sx = mmBox.vw * 0.18, sy = mmBox.vh * 0.75;
await touch('touchStart', [[sx, sy, 1]]);
for (let k = 1; k <= 5; k++) await touch('touchMove', [[sx, sy - k * 14, 1]]);
const stick0 = await page.evaluate(() => ({ my: window.__maze.game.input.moveY, id: window.__maze.game.input.stickId }));
await touch('touchStart', [[sx, sy - 70, 1], [mmBox.x + mmBox.w / 2, mmBox.y + mmBox.h / 2, 2]]);
await tWait(60);
await touch('touchEnd', [[mmBox.x + mmBox.w / 2, mmBox.y + mmBox.h / 2, 2]]);   // en CDP, touchEnd suelta los puntos indicados
await tWait(400);
const multi = await page.evaluate((sx, sy) => { const g = window.__maze.game, r = document.getElementById('mapFull').getBoundingClientRect(), hit = document.elementFromPoint(sx, sy); return { live: !!g.mapLive, state: g.state, my: g.input.moveY, stick: g.input.stickId !== null, on: document.getElementById('mapFull').classList.contains('on'), full: r.width >= innerWidth - 1 && r.height >= innerHeight - 1, overStick: !!hit?.closest('#mapFull') }; }, sx, sy - 70);
await touch('touchEnd', [[sx, sy - 70, 1]]);
// M6B-1: el mapa va a pantalla completa por encima de los controles (sustituye al
// mapa semitransparente del anexo de la M5B): sus gestos son solo del mapa
t('20. Multitáctil: con el joystick pulsado, un toque en el minimapa abre el mapa sin pausar', stick0.my < -0.5 && multi.live && multi.on && multi.state === 'play', JSON.stringify({ stick0, multi }));
t('20. M6B-1: mapa a pantalla completa, encima de los controles; suelta el joystick (nada se queda pegado)', multi.full && multi.overStick && !multi.stick && multi.my === 0, JSON.stringify(multi));
await touch('touchStart', [[sx, sy, 4]]);
for (let k = 1; k <= 5; k++) await touch('touchMove', [[sx + k * 4, sy - k * 14, 4]]);
const walk = await page.evaluate(() => { const g = window.__maze.game; return { my: g.input.moveY, stick: g.input.stickId !== null, look: g.input.lookId != null, live: !!g.mapLive, state: g.state }; });
await touch('touchEnd', [[sx + 20, sy - 70, 4]]);
t('20. Con el mapa abierto, sus gestos no mueven al personaje ni la cámara', walk.my === 0 && !walk.stick && !walk.look && walk.live && walk.state === 'play', JSON.stringify(walk));
await page.evaluate(() => window.__maze.ui.mapView.tick());
const map0 = await page.evaluate(() => ({ ...window.__maze.ui.mapView.view }));
const box = await page.evaluate(() => { const r = document.getElementById('mapFullCv').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
await touch('touchStart', [[cx - 30, cy], [cx + 30, cy, 1]]);
for (let k = 1; k <= 6; k++) await touch('touchMove', [[cx - 30 - k * 12, cy], [cx + 30 + k * 12, cy, 1]]);
await touch('touchEnd', []);
await tWait(300);
const map1 = await page.evaluate(() => ({ ...window.__maze.ui.mapView.view }));
t('20. Zoom táctil con dos dedos (acerca)', map1.size < map0.size * 0.75, `${map0.size.toFixed(0)} → ${map1.size.toFixed(0)} u`);
await touch('touchStart', [[cx, cy]]);
for (let k = 1; k <= 6; k++) await touch('touchMove', [[cx + k * 12, cy + k * 5]]);
await touch('touchEnd', []);
await tWait(300);
const map2 = await page.evaluate(() => ({ ...window.__maze.ui.mapView.view }));
t('21. Desplazamiento del mapa arrastrando (dedo); deja de seguir al jugador', map2.cx < map1.cx - 2 && map2.cy < map1.cy - 0.5 && !map2.follow, JSON.stringify({ from: [map1.cx.toFixed(1), map1.cy.toFixed(1)], to: [map2.cx.toFixed(1), map2.cy.toFixed(1)], follow: map2.follow }));
await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx - 70, cy - 30, { steps: 6 }); await page.mouse.up();
await tWait(250);
const map3 = await page.evaluate(() => ({ ...window.__maze.ui.mapView.view }));
await page.mouse.move(cx, cy); await page.mouse.wheel({ deltaY: 400 });
await tWait(250);
const map4 = await page.evaluate(() => ({ ...window.__maze.ui.mapView.view }));
t('21. Equivalente con ratón: arrastrar y rueda', map3.cx > map2.cx + 2 && map4.size > map3.size, JSON.stringify({ drag: map3.cx - map2.cx, wheel: [map3.size, map4.size] }));
await page.evaluate(() => document.querySelector('[data-mv="center"]').click());
await tWait(250);
const map5 = await page.evaluate(() => { const g = window.__maze.game, H = window.__pk; H.step(20, { my: -1 }); window.__maze.ui.mapView.tick(); return { v: window.__maze.ui.mapView.view, p: { x: g.player.x, y: g.player.y } }; });
t('22. Centrar en el jugador (y lo sigue mientras camina)', map5.v.follow && Math.hypot(map5.v.cx - map5.p.x, map5.v.cy - map5.p.y) < 1, JSON.stringify(map5));
const nmk = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui, mv = ui.mapView;
  g.markers = [];
  g.minimap.reveal(g);   // aquí la simulación va a mano: se cartografía lo que rodea al jugador
  mv.tick();
  document.querySelector('[data-mv="mark"]').click();
  const f = g.minimap.frame, cv = mv.cv, r = cv.getBoundingClientRect(), k = r.width / cv.width;
  return { x: r.x + (g.player.x + 1 - f.wx0) * f.cell * k, y: r.y + (g.player.y - f.wy0) * f.cell * k, ux: r.x + 6, uy: r.y + 6 };
});
await page.mouse.click(nmk.x, nmk.y);
await tWait(150);
await page.evaluate(() => document.querySelector('[data-mk="peligro"]').click());
await tWait(150);
const mkMini = await page.evaluate(() => { const g = window.__maze.game; g.mmT = 0; g.minimap.draw(g, { radius: g.mmZoom || 34, labels: true }); return g.markers.length; });
await page.mouse.click(nmk.ux + 40, nmk.uy + 200);   // fuera de lo visto: no se puede
await tWait(150);
const mk = await page.evaluate(() => ({ list: window.__maze.game.markers.map((m) => m.k), hint: document.querySelector('.map-hint').textContent }));
await page.screenshot({ path: 'docs/fase5/m5b/mapa.png' }).catch(() => {});
await page.mouse.click(nmk.x, nmk.y);   // tocar uno lo quita
await tWait(150);
const mk2 = await page.evaluate(() => window.__maze.game.markers.length);
await page.evaluate(() => { document.querySelector('[data-mv="mark"]').click(); });
t('23. Marcadores: se pone uno sobre lo visto, no a ciegas, y tocarlo lo quita', mk.list.join() === 'peligro' && /visto/.test(mk.hint) && mk2 === 0 && mkMini === 1, JSON.stringify({ ...mk, after: mk2 }));
const sets = await page.evaluate(() => {
  const ui = window.__maze.ui, g = window.__maze.game;
  const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
  set('rngMmSize', 1.4); set('rngMmAlpha', 0.5); set('rngMapAlpha', 0.5); set('rngMmZoom', 50);
  const cs = getComputedStyle(document.documentElement);
  const r = { k: cs.getPropertyValue('--mmK').trim(), a: cs.getPropertyValue('--mmA').trim(), fa: cs.getPropertyValue('--mfA').trim(), z: g.mmZoom, mmOp: getComputedStyle(document.getElementById('minimapWrap')).opacity };
  set('rngMmSize', 1); set('rngMmAlpha', 0.8); set('rngMapAlpha', 0.72); set('rngMmZoom', 34);
  return r;
});
t('23. Ajustes: tamaño, transparencia y alcance del minimapa; transparencia del mapa', +sets.k === 1.4 && +sets.a === 0.5 && +sets.fa === 0.5 && sets.z === 50 && Math.abs(+sets.mmOp - 0.5) < 0.02, JSON.stringify(sets));
const hidMm = await page.evaluate(() => getComputedStyle(document.getElementById('minimapWrap')).visibility);
const xb = await page.evaluate(() => { const r = document.querySelector('#mapFull [data-mv="close"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await touch('touchStart', [[xb.x, xb.y, 3]]); await touch('touchEnd', [[xb.x, xb.y, 3]]);
await tWait(250);
const closed = await page.evaluate(() => ({ live: !!window.__maze.game.mapLive, state: window.__maze.game.state, mm: getComputedStyle(document.getElementById('minimapWrap')).visibility }));
t('22. Cerrar (✕) devuelve el juego sin pausar; con el mapa abierto el minimapa (debajo) se oculta', !closed.live && closed.state === 'play' && hidMm === 'hidden' && closed.mm === 'visible', JSON.stringify({ hidMm, ...closed }));
// alcance del minimapa con dos dedos y ajustes de tamaño / transparencia
const mmb = await page.evaluate(() => { const r = document.getElementById('minimapWrap').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, z: window.__maze.game.mmZoom }; });
await touch('touchStart', [[mmb.x - 10, mmb.y], [mmb.x + 10, mmb.y, 1]]);
for (let k = 1; k <= 5; k++) await touch('touchMove', [[mmb.x - 10 - k * 6, mmb.y], [mmb.x + 10 + k * 6, mmb.y, 1]]);
await touch('touchEnd', []);
await tWait(200);
const mmz = await page.evaluate(() => { const g = window.__maze.game; return { z: g.mmZoom, live: !!g.mapLive, saved: JSON.parse(localStorage.getItem('maze-settings') || localStorage.getItem('mazeSettings') || '{}').mmZoom }; });
t('23. Minimapa: pellizco con dos dedos cambia su alcance (y no abre el mapa)', mmz.z < mmb.z * 0.7 && !mmz.live, JSON.stringify({ before: mmb.z, ...mmz }));

// anexo: lo que se ve con la vista real se pinta (el final de un pasillo, a lo lejos)
const dead = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, p = g.player, mm = g.minimap, W = w.W, f = 0, H = window.__pk;
  const free = (x, y) => x >= 0 && y >= 0 && x < W && y < w.H && !w.isBlocked(f, x, y, true);
  const R1 = w.r1 || { x1: W, y1: w.H };
  // una visual recta de 24–40 celdas libres que acaba en un muro (más allá del radio cercano de 17)
  for (let y = 4; y < R1.y1 - 4; y += 3) for (let x = 4; x < R1.x1 - 45; x += 2) {
    if (!free(x, y)) continue;
    let n = 0; while (n < 45 && free(x + n, y)) n++;
    if (n < 24 || n > 40) continue;
    const oldN = g.isNight, oldF = p.flashOn;
    H.reset(x + 0.5, y + 0.5, 0, f);
    g.isNight = false; mm.seen[f].fill(0); mm.reveal(g);
    const endDay = mm.seen[f][y * W + x + n - 1], wallDay = mm.seen[f][y * W + x + n];
    g.isNight = true; p.flashOn = false; mm.seen[f].fill(0); mm.reveal(g);
    const endNight = mm.seen[f][y * W + x + n - 1];
    p.flashOn = true; p.battery = 1; mm.seen[f].fill(0); mm.reveal(g);
    const endLit = mm.seen[f][y * W + x + n - 1];
    g.isNight = oldN; p.flashOn = oldF;
    return { at: [x, y], len: n, endDay, wallDay, endNight, endLit, fogDen: +(g.renderer._fogDen || 0).toFixed(4) };
  }
  return null;
});
t('Anexo: lo que se ve a lo lejos (final de un pasillo a 24–40 m) se pinta sin recorrerlo; de noche sin luz no', !!dead && dead.endDay > 0 && dead.wallDay > 0 && !dead.endNight, JSON.stringify(dead));

// ---------------- 24. persistencia ----------------
const per = await page.evaluate(async () => {
  const g = window.__maze.game, S = await import('./src/save.js');
  g.markers = [{ id: 'm1', f: 0, x: g.player.x + 1, y: g.player.y, k: 'refugio', by: 'yo' }, { id: 'bad', f: 9, x: 'no', y: 2, k: 'zzz' }];
  g.pkTaken = { pk_x: 2 }; g.pk.lookSeen.add('lk_test');
  const snap = JSON.parse(JSON.stringify(S.snapshot(g, 'test')));
  g.markers = []; g.pkTaken = {}; g.pk.lookSeen.clear();
  S.restoreRun(g, snap);
  return { markers: g.markers, taken: g.pkTaken, look: [...g.pk.lookSeen], z: g.player.z, st: g.player.mv?.st, hasMv: 'mv' in snap.player };
});
t('24. Persistencia: marcas (saneadas), cofres saqueados y miradores vuelven al cargar', per.markers.length === 1 && per.markers[0].k === 'refugio' && per.taken.pk_x === 2 && per.look.includes('lk_test') && !per.hasMv && per.st === 'ground', JSON.stringify(per));

// ---------------- 25. cuatro dificultades ----------------
const diff = await page.evaluate(async () => {
  const R = await import('./src/rules.js'), g = window.__maze.game, d0 = g.difficulty;
  const out = {};
  for (const d of ['facil', 'normal', 'dificil', 'pesadilla']) { g.difficulty = d; out[d] = { chase: (R.D_OF(g).enemy.maxAttackers || 3) + 2, hunt: 2 + Math.floor((R.D_OF(g).enemy.maxAttackers || 3) / 2) }; }
  g.difficulty = d0;
  return out;
});
const dv = Object.values(diff);
t('25. Cuatro dificultades: topes de persecución y caza crecientes', dv.length === 4 && dv.every((v, i) => i === 0 || v.chase >= dv[i - 1].chase) && dv[3].chase > dv[0].chase, JSON.stringify(diff));

// ---------------- 28/29. carga dinámica y rendimiento ----------------
const strm = await page.evaluate(async () => {
  const g = window.__maze.game, H = window.__pk, w = g.world, R = g.renderer, pk3 = R.pk3d;
  const st = (await import('./src/parkour.js'));
  const WM = await import('./src/world.js');
  let L2 = null, buildMs = 1e9;   // la mejor de 3 (el hilo principal lo comparte SwiftShader)
  for (let k = 0; k < 3; k++) { const t0 = performance.now(); L2 = st.buildParkourLayer(w, { T: WM.T, FL: WM.FL }); buildMs = Math.min(buildMs, performance.now() - t0); }
  // f7c5: los recintos de Arte 05 L4 (src/recintos.js, buildCourts) añaden sus piezas a w.pk
  // DESPUÉS de construir la capa (y actualizan stats.feats); según la semilla del día hay o no
  // recintos. Determinista = la capa reconstruida es un prefijo exacto de w.pk.feats y los
  // escondites coinciden
  // EXP-01B: antes se comparaba con la capa reconstruida sobre la rejilla FINAL, pero los
  // espacios interiores (EXP-01) y los pasos a la R3 se tallan DESPUÉS de construir la capa:
  // según la semilla no podía coincidir (fallaba ya en 69fddce con 42 y 12345). Determinista
  // de verdad = el mismo mundo construido otra vez da la misma capa (y la reconstrucción
  // sobre la misma rejilla, siempre la misma).
  const w2 = new WM.World(w.seed, w.art053, w.courtVersion);
  const fk = (L) => L.feats.map((f) => `${f.k}:${f.x0}:${f.y0}`), key = (L) => fk(L).join('|') + '#' + L.caches.map((c) => c.id).join();
  const A = fk(w2.pk), B = fk(w.pk);   // f7c5: los recintos de Arte 05 pueden añadir piezas al final en la partida
  const L3 = st.buildParkourLayer(w, { T: WM.T, FL: WM.FL });
  const same = L2.feats.length > 0 && A.length > 0 && A.length <= B.length && A.every((k, i) => k === B[i]) && w2.pk.caches.map((c) => c.id).join() === w.pk.caches.map((c) => c.id).join() && key(L2) === key(L3);
  // consultas por fotograma
  const q0 = performance.now(); let n = 0;
  for (let i = 0; i < 20000; i++) { const x = 40 + (i * 37) % 700, y = 40 + (i * 53) % 700; if (w.pk.blocked(0, x, y, 0.4, null)) n++; }
  const qUs = (performance.now() - q0) / 20000 * 1000;
  // construir cerca y liberar lejos
  const tw = w.pk.feats.find((f) => f.style === 'tower');
  H.reset((tw.x0 + tw.x1) / 2, tw.y1 + 3, -Math.PI / 2);
  for (let i = 0; i < 6; i++) { pk3.t = 0; pk3.update(g, 0.5, null); }
  const near = pk3.built.size, calls0 = pk3.stats.built;
  const far = w.pk.sites.reduce((a, s) => (Math.hypot(s.x - tw.x0, s.y - tw.y0) > a.d ? { d: Math.hypot(s.x - tw.x0, s.y - tw.y0), s } : a), { d: 0 }).s;
  H.reset(far.x + 3, far.y + 3, 0);
  for (let i = 0; i < 6; i++) { pk3.t = 0; pk3.update(g, 0.5, null); }
  const freedTower = !pk3.built.has(w.pk.sites.find((s) => s.id === tw.site)?.id);
  return { buildMs: +buildMs.toFixed(1), same, qUs: +qUs.toFixed(2), near, calls0, freedTower, live: pk3.built.size, sites: w.pk.sites.length };
});
t('28. Carga dinámica: construye lo cercano y libera lo lejano', strm.near >= 1 && strm.freedTower && strm.live < strm.sites / 3, JSON.stringify(strm));
t('29. Rendimiento: capa determinista, construcción < 120 ms y consulta < 5 µs', strm.same && strm.buildMs < 120 && strm.qUs < 5, JSON.stringify(strm));

// errores
await page.evaluate(() => { const g = window.__maze.game; g.update = window.__realUpdate; });
await tWait(500);
t('Sin errores de JavaScript durante la prueba', errors.length === 0, errors.slice(0, 3).join(' | '));

console.log(`\n${oks} ✅ · ${fails} ❌`);
await browser.close();
process.exit(fails ? 1 : 0);
