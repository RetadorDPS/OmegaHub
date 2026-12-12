/* Misión 6B-1 · U5 — Controles táctiles nuevos.
   - Iconos SVG (ningún emoji como icono de botón), todo dentro de la pantalla
     y sin solapes en cuatro resoluciones.
   - Menú «más»: se abre, ejecuta la acción elegida, se cierra; tocar fuera lo
     cierra sin hacer nada.
   - Arco: un toque corto lo deja tensado; con él tensado se anda (pulgar
     izquierdo) y se apunta con la cámara (pulgar derecho, zona amplia) a la
     derecha y a la izquierda; otro toque dispara; ✕ destensa. Mantener y
     soltar sigue disparando como siempre.
   - Editor: sensibilidad de cámara y de apuntado y la opción del arco;
     un diseño personalizado de antes (con bengala) recibe «MÁS» en pantalla.
   - Contexto: clases ctx-* según lo que pasa.
   Uso: node tools/test-controls6b.mjs   (servidor en :8010) */
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let ok = 0, bad = 0;
const t = (msg, cond, d = '') => { console.log(`${cond ? '✅' : '❌'} ${msg}${d ? ' — ' + d : ''}`); cond ? ok++ : bad++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];

async function open(W, H) {
  // contexto aislado: cada página empieza sin partidas ni ajustes guardados
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase/.test(r.url()) ? r.abort() : r.continue()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulate({ viewport: { width: W, height: H, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36' });
  await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
  return page;
}
async function startRun(page) {
  await page.evaluate(() => document.getElementById('btnNewGame')?.click());
  await page.type('#inpName', 'Ctl');
  await page.click('#btnStart');
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
  await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = 1e6; });
  await sleep(900);
}

// ---------------------------------------------------------------- 1. disposición en 4 resoluciones
for (const [W, H] of [[640, 360], [844, 390], [932, 430], [1280, 800]]) {
  const page = await open(W, H);
  await startRun(page);
  const r = await page.evaluate(() => {
    const els = [...document.querySelectorAll('#touch .tbtn')].filter((e) => getComputedStyle(e).display !== 'none' && e.offsetWidth > 0);
    const box = els.map((e) => { const q = e.getBoundingClientRect(); return { id: e.id, l: q.left, t: q.top, r: q.right, b: q.bottom, w: q.width }; });
    const out = box.filter((q) => q.l < 4 || q.t < 4 || q.r > innerWidth - 4 || q.b > innerHeight - 4).map((q) => q.id);
    const over = [];
    for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
      const a = box[i], c = box[j];
      const ix = Math.min(a.r, c.r) - Math.max(a.l, c.l), iy = Math.min(a.b, c.b) - Math.max(a.t, c.t);
      if (ix > 2 && iy > 2) over.push(a.id + '/' + c.id);
    }
    const emoji = els.filter((e) => { const ic = e.querySelector('.ic'); return !ic || !ic.querySelector('svg') || /\p{Extended_Pictographic}/u.test(ic.textContent); }).map((e) => e.id);
    const small = box.filter((q) => q.w < 34).map((q) => q.id);   // tamaño mínimo para el dedo
    const atk = box.find((q) => q.id === 'btnAttack');
    // zona libre para la cámara: lado derecho por encima de los botones
    const top = Math.min(...box.map((q) => q.t));
    return { n: box.length, out, over, emoji, small, atkGap: Math.round(innerWidth - atk.r), freeH: Math.round(top / innerHeight * 100) };
  });
  t(`Disposición ${W}×${H}: ${r.n} botones dentro de la pantalla, sin solapes ni emojis, ATACAR separado del borde`,
    r.out.length === 0 && r.over.length === 0 && r.emoji.length === 0 && r.small.length === 0 && r.atkGap >= 40, JSON.stringify(r));
  if (W === 844) {
    // ------------------------------------------------------------ 2. menú «más»
    const mb = await page.evaluate(() => { const q = document.getElementById('btnMore').getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
    const lamp0 = await page.evaluate(() => !!window.__maze.game.player.lampOn);
    await page.touchscreen.tap(mb.x, mb.y); await sleep(250);
    const m1 = await page.evaluate(() => { const m = document.getElementById('moreMenu'), q = m.getBoundingClientRect(); const it = [...m.querySelectorAll('[data-more]')]; return { open: !m.classList.contains('hidden'), inside: q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight, n: it.length, svg: it.every((b) => b.querySelector('svg')) }; });
    t('Menú «más»: se abre dentro de la pantalla con 12 acciones (M6B2: «Fabricar») e iconos SVG', m1.open && m1.inside && m1.n === 12 && m1.svg, JSON.stringify(m1));
    const lb = await page.evaluate(() => { const q = document.querySelector('#moreMenu [data-more="lamp"]').getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
    await page.touchscreen.tap(lb.x, lb.y); await sleep(500);
    const m2 = await page.evaluate(() => ({ open: !document.getElementById('moreMenu').classList.contains('hidden'), lamp: !!window.__maze.game.player.lampOn, state: window.__maze.game.state }));
    t('Menú «más»: elegir «Farol» lo enciende o apaga y cierra el menú sin pausar', !m2.open && m2.lamp !== lamp0 && m2.state === 'play', JSON.stringify({ lamp0, ...m2 }));
    await page.touchscreen.tap(mb.x, mb.y); await sleep(250);
    const d0 = await page.evaluate(() => window.__maze.game.player.dir);
    await page.touchscreen.tap(W * 0.3, H * 0.3); await sleep(300);
    const m3 = await page.evaluate(() => ({ open: !document.getElementById('moreMenu').classList.contains('hidden'), lamp: !!window.__maze.game.player.lampOn }));
    t('Menú «más»: tocar fuera lo cierra sin ejecutar nada', !m3.open && m3.lamp === m2.lamp, JSON.stringify(m3));
    void d0;

    // ------------------------------------------------------------ 3. arco
    const cdp = await page.target().createCDPSession();
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q) => ({ x: q[0], y: q[1], id: q[2] ?? 0 })) });
    await page.evaluate(() => { const g = window.__maze.game, p = g.player; p.weapon = 'bow'; p.arrows = 30; p.arrowType = 'flecha_comun'; g.grievers.length = 0; });
    // el juego tiene que haber pasado al menos un fotograma con el arco (aimPad)
    await page.waitForFunction(() => window.__maze.game.input.aimPad === true, { timeout: 15000 });
    await sleep(200);
    const at = await page.evaluate(() => { const q = document.getElementById('btnAttack').getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
    const gtime = () => page.evaluate(() => window.__maze.game.time);
    const waitGame = async (s) => { const t0 = await gtime(); for (let i = 0; i < 150 && (await gtime()) - t0 < s; i++) await sleep(60); };
    // M7A: un toque corto de verdad (90 ms). Con el render por software
    // (swiftshader) un fotograma puede tardar ~300 ms y el toque llegaba como
    // «mantenido» (> 350 ms): durante el toque se pausa SOLO el dibujo 3D
    // (la lógica del puntero y del juego es la real)
    const tap = async (x, y, id, ms = 90) => {
      await page.evaluate(() => { const R = window.__maze.game.renderer; R.__render = R.render; R.render = () => {}; });
      await touch('touchStart', [[x, y, id]]); await sleep(ms); await touch('touchEnd', []);
      await page.evaluate(() => { const R = window.__maze.game.renderer; R.render = R.__render; });
    };
    await tap(at.x, at.y, 7, 90);
    await waitGame(1.0);
    const b1 = await page.evaluate(() => { const g = window.__maze.game; return { lock: g.input.bowLock, held: g.input.attackHeld, draw: +g.player.draw.toFixed(2), cls: document.getElementById('btnAttack').classList.contains('locked'), x: document.getElementById('btnCancelAim').classList.contains('tap'), arrows: g.player.arrows }; });
    t('Arco: un toque corto en ATACAR lo deja tensado (bloqueado), con ✕ a mano', b1.lock && b1.held && b1.draw > 0.5 && b1.cls && b1.x, JSON.stringify(b1));
    // dos pulgares: joystick a la izquierda y cámara a la derecha, a la vez
    const sx = W * 0.14, sy = H * 0.78, cx = W * 0.6, cy = H * 0.32;
    const st0 = await page.evaluate(() => { const p = window.__maze.game.player; return { x: p.x, y: p.y, d: p.dir }; });
    await touch('touchStart', [[sx, sy, 1]]);
    for (let k = 1; k <= 4; k++) await touch('touchMove', [[sx, sy - k * 15, 1]]);
    await touch('touchStart', [[sx, sy - 60, 1], [cx, cy, 2]]);
    for (let k = 1; k <= 8; k++) { await touch('touchMove', [[sx, sy - 60, 1], [cx + k * 16, cy, 2]]); await sleep(40); }
    await waitGame(0.6);
    const st1 = await page.evaluate(() => { const g = window.__maze.game, p = g.player; return { x: p.x, y: p.y, d: p.dir, draw: p.draw, my: g.input.moveY, look: g.input.lookId != null }; });
    for (let k = 1; k <= 16; k++) { await touch('touchMove', [[sx, sy - 60, 1], [cx + 128 - k * 16, cy, 2]]); await sleep(40); }
    await waitGame(0.6);
    const st2 = await page.evaluate(() => { const g = window.__maze.game, p = g.player; return { x: p.x, y: p.y, d: p.dir, draw: p.draw, lock: g.input.bowLock }; });
    await touch('touchEnd', [[sx, sy - 60, 1]]); await touch('touchEnd', []);
    const moved = Math.hypot(st2.x - st0.x, st2.y - st0.y), right = st1.d - st0.d, left = st2.d - st1.d;
    t('Arco tensado: se anda y se gira la cámara a la vez, hacia los dos lados, sin perder la tensión',
      moved > 0.8 && Math.abs(right) > 0.15 && Math.abs(left) > 0.15 && Math.sign(right) === -Math.sign(left) && st1.draw > 0.5 && st2.draw > 0.5 && st2.lock && st1.my < -0.5 && st1.look,
      JSON.stringify({ moved: +moved.toFixed(2), right: +right.toFixed(2), left: +left.toFixed(2), draw: [+st1.draw.toFixed(2), +st2.draw.toFixed(2)] }));
    await tap(at.x, at.y, 8, 90);
    await waitGame(0.3);
    const b2 = await page.evaluate(() => { const g = window.__maze.game; return { lock: g.input.bowLock, held: g.input.attackHeld, arrows: g.player.arrows, draw: g.player.draw }; });
    t('Arco tensado: otro toque en ATACAR dispara y lo libera', !b2.lock && !b2.held && b2.arrows === b1.arrows - 1, JSON.stringify(b2));
    // ✕ destensa
    await tap(at.x, at.y, 9, 90);
    await waitGame(0.4);
    const xb = await page.evaluate(() => { const q = document.getElementById('btnCancelAim').getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2, w: q.width }; });
    await tap(xb.x, xb.y, 10, 60);
    await waitGame(0.3);
    const b3 = await page.evaluate(() => { const g = window.__maze.game; return { lock: g.input.bowLock, held: g.input.attackHeld, arrows: g.player.arrows, draw: g.player.draw }; });
    t('Arco tensado: tocar ✕ lo destensa sin disparar', xb.w > 20 && !b3.lock && !b3.held && b3.arrows === b2.arrows && b3.draw === 0, JSON.stringify({ xb, ...b3 }));
    // mantener y soltar (lo de siempre)
    await touch('touchStart', [[at.x, at.y, 11]]);
    await waitGame(0.9);
    await touch('touchEnd', []);
    await waitGame(0.3);
    const b4 = await page.evaluate(() => { const g = window.__maze.game; return { lock: g.input.bowLock, arrows: g.player.arrows }; });
    t('Arco: mantener ATACAR y soltar dispara como siempre (sin bloquear)', !b4.lock && b4.arrows === b3.arrows - 1, JSON.stringify(b4));
    const ctx = await page.evaluate(() => document.getElementById('touch').className);
    t('Contexto: con el arco, #touch lleva ctx-bow', /ctx-bow/.test(ctx), ctx);

    // ------------------------------------------------------------ 4. editor
    await page.evaluate(() => { window.__maze.game.pause(); window.__maze.ui.ctl.open('panelPause'); });
    await sleep(300);
    const e1 = await page.evaluate(() => {
      const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input')); };
      set('ceCamSens', 1.7); set('ceAimSens', 0.9);
      const c = document.getElementById('ceBowLock'); c.checked = false; c.dispatchEvent(new Event('change'));
      const st = JSON.parse(localStorage.getItem('mazerunner.settings.v1') || '{}');
      const i = window.__maze.game.input;
      const bar = document.querySelector('#ctlEditor .ce-bar').getBoundingClientRect();
      return { sens: i.sens, aim: i.aimSens, lock: i.tapLock, st: [st.sens, st.aimSens, st.bowTapLock], rng: document.getElementById('rngSens').value, barIn: bar.bottom <= innerHeight && bar.top >= 0 };
    });
    t('Editor: sensibilidad de cámara, de apuntado y opción del arco se aplican y se guardan', e1.sens === 1.7 && e1.aim === 0.9 && e1.lock === false && e1.st[0] === 1.7 && e1.st[1] === 0.9 && e1.st[2] === false && e1.rng === '1.7' && e1.barIn, JSON.stringify(e1));
    await page.evaluate(() => document.getElementById('ceSave').click());
    await sleep(200);
    await page.evaluate(() => window.__maze.ui.togglePause?.());
    await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 5000 }).catch(() => {});
    await page.evaluate(() => { const g = window.__maze.game; if (g.state !== 'play') g.state = 'play'; window.__maze.ui.showPanel?.(null); window.__maze.ui.setUiState?.('play'); });
    await sleep(300);
    await tap(at.x, at.y, 12, 90);
    await waitGame(0.3);
    const e2 = await page.evaluate(() => ({ lock: window.__maze.game.input.bowLock, held: window.__maze.game.input.attackHeld }));
    t('Editor: con la opción del arco desactivada, un toque corto no lo bloquea', !e2.lock && !e2.held, JSON.stringify(e2));
  }
  await page.close();
}

// ---------------------------------------------------------------- 5. diseño personalizado de antes
{
  const page = await open(844, 390);
  await page.evaluate(() => {
    const k = 'mazerunner.settings.v1';
    const st = JSON.parse(localStorage.getItem(k) || '{}');
    // diseño M4.2/M5B: con bengala y sin «MÁS»
    st.ctl = { v: 1, profile: 'custom', hand: 'right', stick: { size: 1, sens: 1 }, btn: {
      btnQ0: { x: 0.70, y: 0.55, s: 1, o: 1 }, btnQ1: { x: 0.76, y: 0.55, s: 1, o: 1 }, btnQ2: { x: 0.82, y: 0.55, s: 1, o: 1 }, btnQ3: { x: 0.88, y: 0.55, s: 1, o: 1 },
      btnAction: { x: 0.70, y: 0.72, s: 1, o: 1 }, btnFlash: { x: 0.64, y: 0.72, s: 1, o: 1 }, btnFlare: { x: 0.64, y: 0.9, s: 1, o: 0.8 },
      btnRun: { x: 0.76, y: 0.72, s: 1, o: 1 }, btnWeapon: { x: 0.70, y: 0.9, s: 1, o: 1 }, btnDodge: { x: 0.76, y: 0.9, s: 1, o: 1 },
      btnJump: { x: 0.88, y: 0.7, s: 1, o: 1 }, btnAttack: { x: 0.88, y: 0.88, s: 1, o: 1 }, stickHint: { x: 0.12, y: 0.8, s: 1, o: 1 } } };
    localStorage.setItem(k, JSON.stringify(st));
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
  await startRun(page);
  const c = await page.evaluate(() => {
    const e = document.getElementById('btnMore'), q = e.getBoundingClientRect();
    return { prof: window.__maze.ui.ctl.cfg.profile, vis: getComputedStyle(e).display !== 'none' && q.width > 20, inside: q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight, x: Math.round(q.x), y: Math.round(q.y) };
  });
  t('Diseño personalizado de antes (con bengala): «MÁS» aparece en pantalla, en el sitio de la bengala', c.prof === 'custom' && c.vis && c.inside && Math.abs(c.x + 20 - 0.64 * 844) < 60, JSON.stringify(c));
  await page.close();
}

t('Sin errores de JavaScript', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`\n${ok} ✅ · ${bad} ❌`);
await browser.close();
process.exit(bad ? 1 : 0);
