/* V22 — pruebas de la Huida (final jugable) en el juego real:
   1 Secuencia correcta en el panel → el Agujero se abre y caes al subsuelo
   2 Ruta: salida a 190–260 u de recorrido, ruta continua y sin muros
   3 CRUEL sella las escotillas y apaga las salas seguras
   4 Oleadas: los Grievers caen por el Agujero y te persiguen
   5 Viabilidad: un piloto automático (sprint con aguante, si no trote),
     con daño real y la IA real, llega a la salida. Quedarse quieto no
     es una opción: te alcanzan
   6 Ilan salta contigo y corre a tu lado
   7 Al llegar: victoria, epílogo con Ilan, estadística HUIDA
   8 Morir en la Huida: el Agujero queda abierto y el panel te deja saltar
   9 Guardar y cargar a mitad de la Huida
   El juego se avanza a mano (g.update con dt fijo) para que sea
   reproducible. Requiere servidor en :8010. Uso: node tools/test-escape.mjs */
import puppeteer from 'puppeteer-core';

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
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
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'V22');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });

await page.evaluate(async () => {
  const W = await import('/src/world.js');
  const PL = await import('/src/player.js');
  const g = window.__maze.game;
  g.skipIntro(true);
  g.pause();
  window.__W = W;
  // piloto automático: sigue la ruta de la Huida (sprint si hay aguante)
  window.__auto = null;
  const orig = g.player.update.bind(g.player);
  g.player.update = (dt, inp, game) => {
    const a = window.__auto;
    if (!a) return orig(dt, inp, game);
    const p = g.player, P = g.escape.path;
    let q = null;
    if (a.mode !== 'stay' && P) {
      g.escape.remaining();
      q = P[Math.min(P.length - 1, (g.escape._k ?? 0) + 1)];
      if (Math.hypot(q.x - p.x, q.y - p.y) < 0.8) q = P[Math.min(P.length - 1, (g.escape._k ?? 0) + 2)];
      p.dir = Math.atan2(q.y - p.y, q.x - p.x);
    }
    if (p.stamina > 30) a.spr = true; else if (p.stamina < 6) a.spr = false;
    // M4.1: agotado, afloja el dedo a caminar (así se rearma antes, al 25 %)
    const push = a.mode === 'stay' ? 0 : p.exhausted ? 0.4 : a.spr ? PL.SPRINT_PUSH + 0.05 : PL.TROT_PUSH + 0.1;
    const stub = { moveX: 0, moveY: push ? -1 : 0, stickId: push ? 1 : null, stickPush: push, run: false, trot: false,
      consumeLookX: () => 0, consumeLookY: () => 0, consume: () => false, enabled: true };
    return orig(dt, stub, game);
  };
  // avanza el juego a mano; immortal = sin daño al jugador
  window.__step = (sec, immortal = false, each) => {
    for (let k = 0; k < sec / 0.05; k++) {
      if (g.state === 'dead' || g.state === 'win') break;
      g.state = 'play';
      if (immortal) g.player.health = 1e9;
      g.update(0.05);
      if (each && each(k * 0.05) === true) break;
    }
    if (immortal && g.state !== 'dead' && g.state !== 'win') g.player.health = g.player.maxHealth;
    if (g.state === 'play') g.state = 'paused';
  };
  // abre el Agujero desde el panel, con Ilan siguiéndote
  window.__openHole = async (withIlan) => {
    const p = g.player, w = g.world, cl = w.cliff, c = g.companion;
    g.dayCount = 1; g.cycleT = 120; g.isNight = false;
    p.floor = 0; p.x = cl.panel.x - 1.6; p.y = cl.panel.y + (cl.panel.face > 0 ? 1.2 : -1.2);
    if (withIlan) { c.state = 'follow'; c.fl = 0; c.dead = false; c.hp = 70; const n = w.nearestFloor(0, p.x - 1.2, p.y); c.x = n.x; c.y = n.y; }
    g.state = 'play';
    g.interact();
    const panel = !document.getElementById('panelSeq').classList.contains('hidden');
    g.seq.order.forEach((s) => g.seq.press(s));
    // el panel cierra con dos temporizadores (0,38 s + 0,9 s): se espera al cambio
    for (let k = 0; k < 100 && !g.escape.active && g.state !== 'win'; k++) await new Promise((r) => setTimeout(r, 100));
    if (g.state === 'play') g.pause();
    return panel;
  };
});

// ---------------------------------------------------------------- 1-4, 6
const r1 = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, w = g.world, W = window.__W, esc = g.escape;
  const panel = await window.__openHole(true);
  const P = esc.path || [];
  let gaps = 0, walls = 0;
  for (let k = 1; k < P.length; k++) {
    const d = Math.hypot(P[k].x - P[k - 1].x, P[k].y - P[k - 1].y);
    if (Math.abs(d - W.DIL) > 0.01) gaps++;
    for (let s = 0; s <= 1; s += 0.1) if (w.isBlocked(1, Math.floor(P[k - 1].x + (P[k].x - P[k - 1].x) * s), Math.floor(P[k - 1].y + (P[k].y - P[k - 1].y) * s))) walls++;
  }
  const hole = w.cliff.hole;
  // escotilla sellada (la más cercana del subsuelo)
  const h = w.hatches[0], keep = { x: p.x, y: p.y };
  p.x = h.x + W.DIL / 2; p.y = h.y + W.DIL / 2;
  const { inSafeRoom } = await import('/src/entities.js');
  const safe = inSafeRoom(w, 1, p.x, p.y);
  const hx = Math.floor(p.x), hy = Math.floor(p.y);
  // busca la celda de la escotilla dentro de la celda lógica
  let found = false;
  for (let y = h.y; y < h.y + W.DIL && !found; y++) for (let x = h.x; x < h.x + W.DIL && !found; x++) if (w.typeAt(1, x, y) === W.T.HATCH_UP) { p.x = x + 0.5; p.y = y + 0.5; found = true; }
  g.state = 'play'; g.interact(); g.pause();
  const sealed = p.floor === 1;
  p.x = keep.x; p.y = keep.y;
  return {
    panel, active: esc.active, floor: p.floor, len: Math.round(esc.len), cells: P.length, gaps, walls,
    dHole: Math.round(Math.hypot(esc.start.x - hole.x, esc.start.y - hole.y)),
    safe, sealed, found, ilan: g.companion.state, ilanFl: g.companion.fl, label: g.hudEl.sectorName?.textContent,
  };
});
t('Panel: la secuencia correcta abre el Agujero y empieza la Huida (no la victoria)', r1.panel && r1.active && r1.floor === 1, JSON.stringify({ active: r1.active, floor: r1.floor }));
t('Ruta: la salida está a 190–260 u de recorrido', r1.len >= 190 && r1.len <= 260, `${r1.len} u, ${r1.cells} celdas`);
t('Ruta: continua y sin atravesar muros', r1.gaps === 0 && r1.walls === 0, `saltos ${r1.gaps}, muros ${r1.walls}`);
t('Caída: empiezas bajo el Agujero', r1.dHole < 14, `${r1.dHole} u`);
t('Alarma: las salas seguras no protegen durante la Huida', r1.safe === false);
t('Alarma: las escotillas están selladas', r1.found && r1.sealed);
t('Ilan salta contigo al subsuelo', r1.ilan === 'run' && r1.ilanFl === 1, `${r1.ilan}/${r1.ilanFl}`);

// ---------------------------------------------------------------- 5 (viabilidad)
const sim = async (mode) => page.evaluate((mode) => {
  const g = window.__maze.game, p = g.player, esc = g.escape;
  window.__auto = { mode, spr: true };
  let minGap = 1e9, ilanMax = 0, ilanN = 0, ilanSum = 0, hpMin = p.health, t = 0, waves = 0;
  let outro = null;
  window.__step(150, false, (s) => {
    // M6B-2: la Huida ya no termina la partida (lleva a la Cámara del Custodio): se para al llegar
    if (esc.done) { outro = g.outro?.lines || g._outroLines(); return true; }
    t = s;
    waves = esc.wave;
    for (const gr of g.grievers) if (gr.escapee && !gr.dead && !gr.dormant) minGap = Math.min(minGap, Math.hypot(gr.x - p.x, gr.y - p.y));
    const c = g.companion;
    if (c.state === 'run') { const d = Math.hypot(c.x - p.x, c.y - p.y); ilanMax = Math.max(ilanMax, d); ilanSum += d; ilanN++; }
    hpMin = Math.min(hpMin, p.health);
    if (!(Math.round(s * 20) % 20)) { let gm = 1e9; for (const gr of g.grievers) if (gr.escapee && !gr.dead) gm = Math.min(gm, Math.hypot(gr.x - p.x, gr.y - p.y)); (window.__tr = window.__tr || []).push([Math.round(s), Math.round(esc.remaining()), Math.round(p.stamina), +(p.speedNow || 0).toFixed(1), Math.round(p.health), gm > 1e8 ? '-' : +gm.toFixed(1)]); }
  });
  window.__auto = null;
  return { cause: g.deathCause, state: g.state, t: +t.toFixed(1), left: Math.round(esc.left), waves, chasers: esc.chasers(), minGap: +minGap.toFixed(1), hpMin: Math.round(hpMin), hp: Math.round(p.health),
    ilan: g.companion.state, ilanMean: ilanN ? +(ilanSum / ilanN).toFixed(1) : null, ilanMax: +ilanMax.toFixed(1),
    escT: esc.time ? Math.round(esc.time) : null, lines: (outro || g.outro?.lines || []).map((l) => l[1]), payload: g._endPayload(), inside: !!g.legacy?.inside() };
}, mode);

const run = await sim('run');
t('Viabilidad: corriendo por la ruta (daño real) llegas a la salida (y de ahí a la Cámara del Custodio)', run.state !== 'dead' && run.inside, JSON.stringify({ state: run.state, t: run.t, left: run.left, hpMin: run.hpMin, minGap: run.minGap, waves: run.waves, cause: run.cause }));
t('Oleadas: caen Grievers detrás de ti y te persiguen', run.waves >= 1 && run.minGap < 40, `oleadas ${run.waves}, el más cercano a ${run.minGap} u`);
t('Ilan corre a tu lado durante la Huida', run.ilanMean !== null && run.ilanMean < 12, `media ${run.ilanMean} u, máx ${run.ilanMax} u, estado ${run.ilan}`);
t('Final: el epílogo cuenta la Huida', /CRUEL/.test(run.lines[0] || '') && run.lines.length === 4, run.lines[0]);
t('Final: el epílogo habla de Ilan según cómo acabó', /Ilan/.test(run.lines[2] || '') && (run.ilan === 'down' ? /suelo del túnel/ : run.ilan === 'run' ? /los dos/ : /./).test(run.lines[2] || ''), `${run.ilan}: ${run.lines[2]}`);
t('Final: la estadística HUIDA se guarda', typeof run.payload.escape === 'number' && run.payload.escape > 0, `${run.payload.escape} s`);

// ---------------------------------------------------------------- 8 (morir: el Agujero sigue abierto)
await page.evaluate(() => { const g = window.__maze.game; g.quit?.(); window.__maze.ui.showPanel('panelTitle'); });
await page.evaluate(() => { document.getElementById('btnNewGame').click(); document.getElementById('btnStart').click(); });
await new Promise((r) => setTimeout(r, 300));
if (await page.evaluate(() => window.__maze.game.state !== 'play')) await page.evaluate(() => document.getElementById('cfYes').click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
const r8 = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, esc = g.escape;
  g.skipIntro(true); g.pause();
  // el piloto automático hay que volver a ponerlo (jugador nuevo)
  const orig = p.update.bind(p);
  p.update = (dt, inp, game) => orig(dt, window.__auto ? { moveX: 0, moveY: 0, stickId: null, stickPush: 0, run: false, trot: false, consumeLookX: () => 0, consumeLookY: () => 0, consume: () => false } : inp, game);
  await window.__openHole(false);
  const began = esc.active;
  window.__auto = { mode: 'stay' };
  window.__step(120, false);
  window.__auto = null;
  const died = g.state === 'dead';
  const afterDeath = { active: esc.active, hole: g.holeOpen, alarm: g.world.escapeAlarm };
  g.revivesLeft = Math.max(1, g.revivesLeft || 0);
  const rev = g.revive();
  // de vuelta al panel: salta directamente, sin teclado
  const cl = g.world.cliff;
  p.floor = 0; p.x = cl.panel.x - 1.6; p.y = cl.panel.y + (cl.panel.face > 0 ? 1.2 : -1.2);
  g.state = 'play'; g.interact(); g.pause();
  const panelShown = !document.getElementById('panelSeq').classList.contains('hidden');
  return { began, died, afterDeath, rev, again: esc.active && p.floor === 1, panelShown, tries: esc.tries };
});
t('Quedarse quieto: los Grievers te alcanzan y mueres', r8.began && r8.died, JSON.stringify({ began: r8.began, died: r8.died }));
t('Muerte: la Huida se detiene, la alarma se apaga y el Agujero sigue abierto', !r8.afterDeath.active && r8.afterDeath.hole && !r8.afterDeath.alarm, JSON.stringify(r8.afterDeath));
t('Revivir: el panel te deja volver a saltar sin teclear la clave', r8.rev && r8.again && !r8.panelShown && r8.tries === 2, JSON.stringify({ rev: r8.rev, again: r8.again, panel: r8.panelShown, tries: r8.tries }));

// ---------------------------------------------------------------- 9 (guardar y cargar)
const r9 = await page.evaluate(async () => {
  const g = window.__maze.game, esc = g.escape;
  window.__step(10, true);
  const S = await import('/src/save.js');
  const snap = JSON.parse(JSON.stringify(S.snapshot(g, 'test')));
  const want = { active: esc.active, wave: esc.wave, t: Math.round(esc.t), len: Math.round(esc.len), hole: g.holeOpen, esc: g.grievers.filter((x) => x.escapee).length };
  esc.reset(); g.holeOpen = false;
  S.restoreRun(g, snap);
  const got = { active: esc.active, wave: esc.wave, t: Math.round(esc.t), len: Math.round(esc.len), hole: g.holeOpen, esc: g.grievers.filter((x) => x.escapee).length };
  return { want, got, alarm: g.world.escapeAlarm };
});
t('Guardado: la Huida a medias sobrevive a guardar y cargar', JSON.stringify(r9.want) === JSON.stringify(r9.got) && r9.alarm, JSON.stringify(r9.got));

t('Sin errores de JavaScript', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} prueba(s) fallida(s)` : '\nV22: todas las pruebas OK');
process.exit(fails ? 1 : 0);
