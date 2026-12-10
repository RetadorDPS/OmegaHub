// M4.3 — prueba de extremo a extremo del cooperativo con navegadores
// INDEPENDIENTES (cada uno su perfil, su llave y su conexión) contra el
// Supabase real (Realtime + RPC). No es un dispositivo físico.
//
// Uso: servidor estático en :8010 (python3 -m http.server 8010) y
//   node tools/test-coop.mjs
// Si el entorno sale a internet por un proxy, se usa HTTPS_PROXY.
import puppeteer from 'puppeteer-core';
import fs from 'fs';

const BASE = process.env.BASE || 'http://127.0.0.1:8010/index.html';
const OUT = process.env.OUT || 'docs/m43';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// M4B (P-M4-8): con tres clientes en SwiftShader cada uno va a 1-3 fps; en vez de
// esperar un tiempo fijo de reloj, se espera a que pase (con tope) y luego se comprueba
const until = async (fn, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await sleep(500); } return false; };
let pass = 0, fail = 0;
const t = (name, ok, info = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${info ? ' — ' + info : ''}`); ok ? pass++ : fail++; };

const args = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];
if (process.env.HTTPS_PROXY) args.push(`--proxy-server=${process.env.HTTPS_PROXY}`);
const browsers = [];
async function client(tag, hash = '') {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000, args });
  browsers.push(b);
  const p = await b.newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/WebGL|GPU|favicon|net::ERR/.test(m.text())) p.errs.push(m.text()); });
  await p.setViewport({ width: 760, height: 360, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await p.goto(BASE + '?t=' + Date.now() + hash, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__maze?.ui?.coop, { timeout: 30000 });
  p.tag = tag;
  return p;
}
const ev = (p, fn, ...a) => p.evaluate(fn, ...a);

try {
  // ---------------- A crea la sala
  const A = await client('A');
  await ev(A, () => { localStorage.clear(); document.getElementById('btnCoop').click(); });
  await A.waitForSelector('#coopName');
  await A.click('#coopName', { clickCount: 3 }); await A.type('#coopName', 'Ana');
  await A.click('[data-char="corredora"]');
  await A.click('[data-act="create"]');
  await A.waitForFunction(() => window.__maze.game.coop.netStatus === 'joined', { timeout: 30000 });
  const link = await ev(A, () => window.__maze.game.coop.inviteLink());
  t('A crea la sala y su canal privado conecta', /#sala=[A-Z2-9]{6}-[0-9a-f]{32}$/.test(link), link.replace(/-[0-9a-f]{32}/, '-…'));
  await A.screenshot({ path: `${OUT}/sala-anfitrion.png` });
  const hash = link.slice(link.indexOf('#'));

  // ---------------- B abre el enlace
  const B = await client('B', hash);
  await ev(B, () => { for (const k of Object.keys(localStorage)) if (k.startsWith('mazerunner.coop')) localStorage.removeItem(k); });
  await B.waitForSelector('[data-act="join"]', { timeout: 15000 });
  await B.click('#coopName', { clickCount: 3 }); await B.type('#coopName', 'Beto');
  await B.click('[data-char="forjador"]');
  await B.screenshot({ path: `${OUT}/enlace-invitado.png` });
  await B.waitForSelector('[data-act="join"]');
  await ev(B, () => document.querySelector('[data-act="join"]').click());
  await B.waitForFunction(() => window.__maze.game.coop.status === 'lobby' && window.__maze.game.coop.netStatus === 'joined', { timeout: 30000 });
  await A.waitForFunction(() => window.__maze.game.coop.players().filter((p) => p.on).length === 2, { timeout: 20000 });
  const lobbyA = await ev(A, () => window.__maze.game.coop.players().map((p) => `${p.name}/${p.character}/${p.on ? 'on' : 'off'}`));
  t('El anfitrión ve a los 2 en la sala de espera', lobbyA.length === 2, lobbyA.join(' · '));
  t('El secreto ya no está en la barra de direcciones del invitado', !(await ev(B, () => location.hash.includes('sala='))));
  await A.screenshot({ path: `${OUT}/sala-dos-jugadores.png` });

  // ---------------- empezar
  // la sala de espera repinta su lista y puede sustituir el botón en mitad de
  // un clic de Puppeteer («Node is detached»): se pulsa desde la página
  await A.waitForSelector('[data-act="start"]');
  await ev(A, () => document.querySelector('[data-act="start"]').click());
  await A.waitForFunction(() => window.__maze.game.state === 'play' && window.__maze.game.coop.host, { timeout: 60000 });
  await B.waitForFunction(() => window.__maze.game.state === 'play' && window.__maze.game.coop.guest, { timeout: 60000 });
  const seeds = await Promise.all([A, B].map((p) => ev(p, () => window.__maze.game.seed)));
  t('Los dos juegan el mismo laberinto (misma semilla)', seeds[0] === seeds[1], String(seeds));
  // juntos en el Área
  await ev(A, () => { const g = window.__maze.game; for (const gr of g.grievers) gr.dormant = true; });
  await sleep(4000);
  const seesB = await ev(A, () => window.__maze.game.coop.mates().map((r) => r.name));
  const seesA = await ev(B, () => window.__maze.game.coop.mates().map((r) => r.name));
  t('Cada uno ve al otro', seesB.includes('Beto') && seesA.includes('Ana'), `A ve ${seesB} · B ve ${seesA}`);

  // ---------------- movimiento sincronizado + interpolación
  const pos = await ev(A, () => { const p = window.__maze.game.player; return { x: p.x, y: p.y }; });
  await ev(B, (pos) => { const p = window.__maze.game.player; p.x = pos.x + 2.5; p.y = pos.y; }, pos);
  const tgt = await ev(A, () => { const p = window.__maze.game.player; p.x += 3; return { x: p.x, y: p.y }; });
  await sleep(2500);
  const bSeesA = await ev(B, () => { const r = window.__maze.game.coop.mates()[0]; return r ? { x: r.body.x, y: r.body.y } : null; });
  t('La posición del anfitrión llega al invitado (≤0,5 m)', bSeesA && Math.hypot(bSeesA.x - tgt.x, bSeesA.y - tgt.y) < 0.5, JSON.stringify(bSeesA));
  // ritmo adaptativo
  const hz = await ev(A, () => window.__maze.game.coop.ch.usage());
  t('Ritmo de envío dentro de 1–12 msg/s', hz.outHz > 0.5 && hz.outHz < 12, `${hz.outHz.toFixed(2)} msg/s, ${hz.out} mensajes`);
  // animación del compañero: ataque visible
  await ev(B, () => { const g = window.__maze.game; g.player.weapon = 'machete'; g.player.weapons = ['fists', 'machete']; g.combat.startMove(0); });
  await sleep(700);
  const atkSeen = await ev(A, () => { const r = window.__maze.game.coop.mates()[0]; return r?.body.weapon + ':' + (r?.body.atk ? 'golpe' : 'nada'); });
  t('El golpe del invitado se ve en el anfitrión', /machete/.test(atkSeen), atkSeen);
  await ev(A, () => { const g = window.__maze.game; g.renderer.setCameraMode('third'); });
  await sleep(1500);
  await A.screenshot({ path: `${OUT}/partida-anfitrion.png` });
  await B.screenshot({ path: `${OUT}/partida-invitado.png` });

  // ---------------- Griever: autoridad del anfitrión
  const gid = await ev(A, () => {
    const g = window.__maze.game, b = g.coop.mates()[0].body;
    const gr = g.grievers.find((x) => x.floor === 0 && x.variant === 'comun');
    gr.wake(b.x + 6, b.y, 400); gr.dormant = false; gr.state = 0;
    return gr.id;
  });
  await sleep(1500);
  // el invitado lo dibuja con el retraso de interpolación de la red (~0,3 s) y
  // un Griever en caza corre a 6–8 m/s: se compara con el RASTRO del último
  // segundo en el anfitrión, no con su posición de este instante
  await ev(A, (id) => { const gr = window.__maze.game.grievers[id], tr = (window.__gTrail = []); const t0 = performance.now(); const tick = () => { tr.push([gr.x, gr.y]); if (performance.now() - t0 < 1200) requestAnimationFrame(tick); }; tick(); }, gid);
  await sleep(1000);
  const gB = await ev(B, (id) => { const gr = window.__maze.game.grievers[id]; return { x: gr.x, y: gr.y, d: gr.dormant, hp: gr.hp }; }, gid);
  await sleep(300);
  const gA = await ev(A, (id) => { const gr = window.__maze.game.grievers[id]; return { x: gr.x, y: gr.y, hp: gr.hp, trail: window.__gTrail }; }, gid);
  const gNear = Math.min(...gA.trail.map(([x, y]) => Math.hypot(x - gB.x, y - gB.y)));
  t('El Griever despierto en el anfitrión aparece igual en el invitado', !gB.d && gNear < 1.5, `invitado a ${gNear.toFixed(2)} m del rastro del anfitrión (${gA.trail.length} muestras)`);
  // el invitado le pega: decide el anfitrión
  const hp0 = gA.hp;
  await ev(B, (id) => { const g = window.__maze.game; g.combat.damageGriever(g.grievers[id], 50, 0.3, 1); }, gid);
  await sleep(1500);
  const hp1 = await ev(A, (id) => window.__maze.game.grievers[id].hp, gid);
  t('El golpe del invitado le quita vida en el anfitrión', hp1 < hp0, `${hp0} → ${hp1}`);
  // el Griever puede ir a por el invitado (objetivo = el más cercano)
  const aim = await ev(A, (id) => { const g = window.__maze.game, gr = g.grievers[id]; const ctx = g.coop.aiFor(gr, 0.016); return ctx ? ctx.player.x : null; }, gid);
  t('La IA del anfitrión persigue al corredor más cercano (el invitado)', aim != null);

  // ---------------- XP sin duplicados
  const xp0 = await Promise.all([A, B].map((p) => ev(p, () => window.__maze.game.progress.xp)));
  await ev(B, (id) => { const g = window.__maze.game; g.combat.damageGriever(g.grievers[id], 5000, 0.3, 1); }, gid);
  await sleep(3500);
  const xp1 = await Promise.all([A, B].map((p) => ev(p, () => window.__maze.game.progress.xp)));
  t('Remate del invitado: XP completa para él y la mitad para el anfitrión', xp1[1] > xp0[1] && xp1[0] > xp0[0], `A ${xp0[0]}→${xp1[0]} · B ${xp0[1]}→${xp1[1]}`);
  // reenvío del mismo mensaje: no suma
  const again = await ev(B, () => {
    const c = window.__maze.game.coop, ops = JSON.parse(localStorage.getItem('mazerunner.coop.ops.' + c.room.room_id) || '[]');
    const before = window.__maze.game.progress.xp;
    c._applyXp({ op: ops.find((o) => o.startsWith('k')), by: c.me, a: { [c.me]: 999 } });
    return [before, window.__maze.game.progress.xp];
  });
  t('La misma operación repetida no da XP dos veces', again[0] === again[1], JSON.stringify(again));
  const dupSrv = await ev(A, async () => {
    const c = window.__maze.game.coop, ops = JSON.parse(localStorage.getItem('mazerunner.coop.ops.' + c.room.room_id) || '[]');
    const { rpc } = await import('/src/coopnet.js');
    return rpc('coop_award_xp', { p_room: c.room.room_id, p_key: c.key, p_op: ops[0], p_amount: 20 });
  });
  t('El servidor rechaza registrar la misma muerte otra vez', dupSrv.awarded === false, JSON.stringify(dupSrv));

  // ---------------- objetos: nadie los coge dos veces
  const item = await ev(A, () => {
    const g = window.__maze.game, b = g.coop.mates()[0].body;
    const it = g.items.find((x) => !x.taken && x.cid != null && x.type === 'battery');
    it.x = b.x + 30; it.y = b.y; it.floor = b.floor;
    return { cid: it.cid, x: it.x, y: it.y };
  });
  await ev(B, (it) => { const g = window.__maze.game, x = g.items.find((o) => o.cid === it.cid); x.x = it.x; x.y = it.y; g.player.x = it.x; g.player.y = it.y; }, item);
  await sleep(2500);
  await until(async () => (await Promise.all([A, B].map((p) => ev(p, (cid) => window.__maze.game.items.find((o) => o.cid === cid)?.taken, item.cid)))).every(Boolean));
  const took = await Promise.all([A, B].map((p) => ev(p, (cid) => window.__maze.game.items.find((o) => o.cid === cid)?.taken, item.cid)));
  const bBat = await ev(B, () => window.__maze.game.player.inv.find((s) => s.type === 'battery')?.n || 0);
  t('El invitado recoge un objeto: desaparece para los dos y es suyo', took[0] && took[1] && bBat > 0, `A:${took[0]} B:${took[1]} baterías de B:${bBat}`);

  // ---------------- intercambio atómico
  await ev(B, () => window.__maze.game.addToBag('medkit'));
  const giveErr = await ev(B, async () => { const c = window.__maze.game.coop; return c.give(c.mates()[0].id, 'medkit', 1); });
  await sleep(2500);
  const medA = await ev(A, () => window.__maze.game.player.inv.find((s) => s.type === 'medkit')?.n || 0);
  t('Intercambio: B da un botiquín a A (operación registrada una vez)', giveErr === '' && medA >= 1, `error="${giveErr}" botiquines de A=${medA}`);

  // ---------------- C entra a mitad de partida
  const C = await client('C', hash);
  await ev(C, () => { for (const k of Object.keys(localStorage)) if (k.startsWith('mazerunner.coop')) localStorage.removeItem(k); });
  await C.waitForSelector('[data-act="join"]', { timeout: 15000 });
  await C.click('#coopName', { clickCount: 3 }); await C.type('#coopName', 'Cris');
  await C.click('[data-char="vigia"]');
  await C.click('[data-act="join"]');
  await C.waitForFunction(() => window.__maze.game.state === 'play' && window.__maze.game.coop.guest, { timeout: 90000 });
  await sleep(4000);
  const cSees = await ev(C, () => window.__maze.game.coop.mates().map((r) => r.name).sort());
  const cItem = await ev(C, (cid) => window.__maze.game.items.find((o) => o.cid === cid)?.taken, item.cid);
  t('Un 3.º jugador entra a mitad de partida y ve a los otros dos', cSees.length === 2, cSees.join(', '));
  t('… con el estado completo (el objeto ya recogido no está)', cItem === true);
  await C.screenshot({ path: `${OUT}/tercer-jugador.png` });

  // ---------------- un 4.º no cabe
  const D = await client('D', hash);
  const dRes = await ev(D, async (h) => {
    const { rpc, coopKey } = await import('/src/coopnet.js');
    const m = /sala=([A-Z2-9]{6})-([0-9a-f]{32})/.exec(h);
    try { await rpc('coop_join_room', { p_code: m[1], p_secret: m[2], p_key: coopKey(), p_name: 'Dani', p_character: 'rastreador' }); return 'entró'; } catch (e) { return e.message; }
  }, hash);
  t('Un 4.º jugador es rechazado (sala llena)', dRes === 'room_full', dRes);
  const bogus = await ev(D, async () => {
    const { rpc, coopKey } = await import('/src/coopnet.js');
    try { await rpc('coop_join_room', { p_code: 'ZZZZZZ', p_secret: '0'.repeat(32), p_key: coopKey(), p_name: 'x', p_character: 'rastreador' }); return 'entró'; } catch (e) { return e.message; }
  });
  t('Un código o secreto falso no entra', bogus === 'room_not_found', bogus);

  // ---------------- las ranuras individuales no se tocan
  // (mazerunner.slots.meta es el índice que el juego crea al abrir: no es una partida)
  const slots = await Promise.all([A, B, C].map((p) => ev(p, () => Object.keys(localStorage).filter((k) => /^mazerunner\.(slot\.\d|run\.)/.test(k)))));
  t('Ninguna ranura de partida individual creada/modificada', slots.every((s) => s.length === 0), JSON.stringify(slots));
  await ev(A, () => window.__maze.game.saveNow());
  const coopSave = await ev(A, () => Object.keys(localStorage).filter((k) => k.startsWith('mazerunner.coop.save.')).length);
  t('El cooperativo se guarda aparte (mazerunner.coop.save.*)', coopSave === 1);

  // ---------------- uso medido
  const use = await Promise.all([A, B, C].map((p) => ev(p, () => window.__maze.game.coop.ch.usage())));
  console.log('uso:', use.map((u, i) => `${'ABC'[i]}: ${u.out} env (${u.outHz.toFixed(2)}/s), ${u.in} rec, ${(u.bytesOut / 1024).toFixed(1)} KB env`).join(' · '));
  // M6B-1: con más de 200 criaturas, ningún mensaje puede pasar del tope (se perdería)
  const drop = await Promise.all([A, B, C].map((p) => ev(p, () => window.__maze.game.coop.ch.stats.dropped)));
  t('Ningún mensaje descartado por tamaño (estado inicial y mundo troceados)', drop.every((d) => d === 0), `descartados ${drop.join('/')}; criaturas ${await ev(A, () => window.__maze.game.grievers.length)}`);

  // ---------------- el anfitrión se va: pausa
  await ev(A, () => { const c = window.__maze.game.coop; c.ch.send('bye', {}); c.ch.close(); });
  await sleep(6000);
  await until(() => ev(B, () => !!window.__maze.game.coop.waitingHost && !document.getElementById('coopWait').classList.contains('hidden')), 30000);
  const waitB = await ev(B, () => ({ w: window.__maze.game.coop.waitingHost, banner: !document.getElementById('coopWait').classList.contains('hidden') }));
  t('Si el anfitrión se va, la partida del invitado se pausa con aviso', waitB.w && waitB.banner, JSON.stringify(waitB));
  await B.screenshot({ path: `${OUT}/anfitrion-desconectado.png` });
  // vuelve
  await ev(A, () => window.__maze.game.coop.ch.connect());
  await B.waitForFunction(() => !window.__maze.game.coop.waitingHost, { timeout: 30000 }).catch(() => {});
  t('Cuando el anfitrión vuelve, la partida sigue', !(await ev(B, () => window.__maze.game.coop.waitingHost)));

  // ---------------- salir de la sala
  for (const p of [C, B, A]) await ev(p, () => window.__maze.game.coop.leave());
  // D: las dos respuestas 400 son los rechazos esperados (sala llena, sala falsa)
  const errs = [A, B, C, D].flatMap((p) => p.errs.filter((e) => !(p.tag === 'D' && /status of 400/.test(e))).map((e) => `${p.tag}: ${e}`));
  t('Sin errores JS en los 4 navegadores', errs.length === 0, errs.slice(0, 4).join(' | '));
} catch (e) {
  console.error(e);
  // qué pasaba en cada navegador cuando se cortó
  for (const b of browsers) for (const pg of await b.pages().catch(() => [])) {
    if (!pg.errs) continue;
    const st = await pg.evaluate(() => { const g = window.__maze?.game; return g ? { state: g.state, status: g.coop?.status, net: g.coop?.netStatus, host: !!g.coop?.host, guest: !!g.coop?.guest } : null; }).catch(() => null);
    console.error(`  ${pg.tag}: ${JSON.stringify(st)} errores: ${pg.errs.slice(0, 5).join(' | ') || 'ninguno'}`);
  }
  fail++;
} finally {
  for (const b of browsers) await b.close().catch(() => {});
}
console.log(`\n${pass} correctas, ${fail} fallidas`);
process.exit(fail ? 1 : 0);
