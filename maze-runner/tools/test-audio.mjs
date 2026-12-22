/* Prueba del sistema de sonido (Misión 1) en navegador real.
   Requiere: un servidor estático en :8010 (python3 -m http.server 8010)
   Uso: node tools/test-audio.mjs
   Comprueba con el juego de verdad (no con simulaciones): carga del banco,
   pisadas sincronizadas con la zancada y por superficie, estados de la
   música, voces de criaturas al cambiar de estado, oclusión por muros,
   límite de voces, volúmenes por grupo, pausa, indicadores visuales y
   que no haya errores de JS. */
import puppeteer from 'puppeteer-core';

const URL = 'http://localhost:8010/index.html';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 900, height: 420, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });

await page.goto(URL, { waitUntil: 'load' });
await page.waitForNavigation({ waitUntil: 'load', timeout: 4000 }).catch(() => {});
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 20000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Audio');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });   // M14.1: la partida espera al protagonista (hasta 9 s)
await page.evaluate(() => window.__maze.game.skipIntro(true));

// 1. banco de sonidos
await page.waitForFunction(() => window.__maze.game.audio.e.ready, { timeout: 15000 }).catch(() => {});
await wait(6000);
const bank = await page.evaluate(() => {
  const e = window.__maze.game.audio.e;
  return { ready: e.ready, ctx: e.ctx?.state, files: Object.keys(e.manifest || {}).length, decoded: e.buffers.size, mb: +(e.memoryUsed() / 1048576).toFixed(1), budget: +(e.memBudget / 1048576).toFixed(0), voices: e.maxVoices };
});
t('El motor de audio carga el manifiesto y decodifica el núcleo', bank.ready && bank.files > 250 && bank.decoded > 40, JSON.stringify(bank));
t('Memoria de audio dentro del presupuesto', bank.mb < bank.budget, `${bank.mb} MB de ${bank.budget} MB`);

await page.evaluate(() => { const g = window.__maze.game; g.events.log = []; g.audio.e.stats.played = 0; });

// 2. pisadas: andar 3 s y comparar con la zancada lógica
await page.evaluate(() => { window.__maze.game.renderer.mode = 'third'; });
await wait(400);
await page.keyboard.down('w');
// muestreo de la altura de los pies frente a la fase (calibración de contactos)
const samples = await page.evaluate(() => new Promise((res) => {
  const g = window.__maze.game, out = [];
  const cg = g.renderer?.charGroup;
  const fl = cg?.getObjectByName('foot_l'), fr = cg?.getObjectByName('foot_r');
  const T0 = performance.now();
  const V = cg ? new cg.position.constructor() : null;
  const f = () => {
    if (fl && fr && g.player.moving) {
      cg.updateMatrixWorld(true);
      const yl = fl.getWorldPosition(V).y, yr = fr.getWorldPosition(V).y;
      out.push([g.player.gaitPhi, yl, yr]);
    }
    if (performance.now() - T0 < 3500) requestAnimationFrame(f); else res(out);
  };
  f();
}));
await page.keyboard.up('w');
await wait(300);
const steps = await page.evaluate(() => {
  const L = window.__maze.game.events.log.filter((e) => e.type === 'player.step');
  return { n: L.length, surf: [...new Set(L.map((e) => e.data.surface))], played: window.__maze.game.audio.e.stats.played };
});
t('Andar produce pisadas sincronizadas con la zancada', steps.n >= 3 && steps.played >= steps.n, JSON.stringify(steps));
if (samples.length > 8) {
  const bins = Array.from({ length: 10 }, () => ({ l: 0, r: 0, n: 0 }));
  for (const [ph, yl, yr] of samples) { const b = bins[Math.min(9, Math.floor(ph * 10))]; b.l += yl; b.r += yr; b.n++; }
  const avg = bins.map((b, i) => (b.n ? { i, l: b.l / b.n, r: b.r / b.n } : null)).filter(Boolean);
  const minL = avg.reduce((a, b) => (b.l < a.l ? b : a)), minR = avg.reduce((a, b) => (b.r < a.r ? b : a));
  console.log('   alturas por fase:', avg.map((b) => `${b.i / 10}:${b.l.toFixed(3)}/${b.r.toFixed(3)}`).join(' '));
  console.log('   calibración: pie izq. más bajo en fase', (minL.i / 10).toFixed(1), '· pie der. en fase', (minR.i / 10).toFixed(1), `(${samples.length} muestras)`);
  const span = Math.max(...avg.map((b) => b.l)) - Math.min(...avg.map((b) => b.l));
  t('Los pies tocan el suelo en fases opuestas de la zancada (esqueleto animado)', span > 0.03 && Math.abs(((minL.i - minR.i + 10) % 10) - 5) <= 1, `izq=${minL.i / 10} der=${minR.i / 10} recorrido=${span.toFixed(3)}`);
} else console.log('   (sin muestras de huesos de pies: personaje procedural en esta calidad)');

// 3. superficies distintas según el bioma
const surfaces = await page.evaluate(async () => {
  const m = await import('./src/audio.js');
  const g = window.__maze.game, w = g.world, set = new Set();
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * w.W, y = Math.random() * w.H;
    if (w.typeAt(0, Math.floor(x), Math.floor(y)) !== 0) continue;
    set.add(m.surfaceAt(g, x, y, 0));
  }
  set.add(m.surfaceAt(g, 10, 10, 1));
  return [...set];
});
t('Pisadas por superficie (piedra, hierba, tierra, madera, grava, metal…)', surfaces.length >= 5, surfaces.join(','));

// 4. música: campamento de día
await wait(1500);
const camp = await page.evaluate(() => { const m = window.__maze.game.audio.music; return { st: m.state, playing: !!m.cur && !m.cur.el.paused, t: m.cur?.el.currentTime || 0 }; });
t('Música de campamento en el Área de día (en streaming)', camp.st === 'camp' && camp.playing, JSON.stringify(camp));

// 5. combate: una criatura persigue al jugador muy cerca
const combat = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  const gr = g.grievers.find((x) => x.variant === 'comun') || g.grievers[0];
  gr.dormant = false; gr.dead = false; gr.floor = p.floor; gr.x = p.x + 4; gr.y = p.y; gr.state = 1; gr.target = p;
  g.events.log = [];
  await new Promise((r) => setTimeout(r, 1800));
  const m = g.audio.music;
  return { st: m.state, voc: g.events.log.filter((e) => e.type === 'creature.vocal').map((e) => e.data.ev), cs: g.events.log.filter((e) => e.type === 'creature.state').length, grv: gr.variant };
});
t('Una criatura cerca en caza dispara la música de combate', combat.st === 'combat', JSON.stringify(combat));
t('La criatura avisa con su voz al detectar (alerta/rugido)', combat.voc.includes('alert') || combat.voc.includes('roar'), combat.voc.join(','));

// 6. histéresis: la caza termina pero la música aguanta unos segundos
const hyst = await page.evaluate(async () => {
  const g = window.__maze.game;
  for (const gr of g.grievers) { if (gr.state === 1) { gr.state = 0; gr.x += 200; gr.dormant = true; } }
  // La retención (6 s) se cuenta desde que empezó la música de combate. Con SwiftShader, entre el paso
  // anterior y este pueden pasar varios segundos de reloj, así que se cuenta desde aquí.
  if (g.audio.music.state === 'combat') g.audio.music.since = performance.now();
  await new Promise((r) => setTimeout(r, 1500));
  const a = g.audio.music.state;
  await new Promise((r) => setTimeout(r, 7500));
  return { during: a, after: g.audio.music.state };
});
t('La música de combate se mantiene un momento y luego se calma', hyst.during === 'combat' && hyst.after !== 'combat', JSON.stringify(hyst));

// 7. oclusión por muros
const occ = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, p = g.player, e = g.audio.e;
  // un punto al otro lado de un muro cercano
  for (let r = 3; r < 40; r++) for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
    if (w.typeAt(p.floor, Math.floor(x), Math.floor(y)) === 0 && !w.hasLineOfSight(p.floor, p.x, p.y, x, y, 99)) return { r, occ: e.occlusion(x, y, p.floor), clear: e.occlusion(p.x + 0.5, p.y, p.floor) };
  }
  return null;
});
t('Los muros amortiguan los sonidos (oclusión)', occ && occ.occ > 0 && occ.clear === 0, JSON.stringify(occ));

// 8. límite de voces (polifonía)
const poly = await page.evaluate(() => {
  const e = window.__maze.game.audio.e, p = window.__maze.game.player;
  const s0 = { ...e.stats };
  const pool = ['combat.hitFlesh', 'combat.swing', 'step.stone', 'step.grass', 'step.dirt', 'player.cloth', 'cr.comun.step', 'cr.acechador.step', 'cr.bruto.step', 'cr.palido.step', 'cr.comun.growl', 'cr.acechador.growl', 'cr.bruto.growl', 'cr.escupidor.growl', 'cr.palido.growl', 'bow.release', 'arrow.fly', 'combat.hitHeavy', 'player.hurt', 'combat.clash'];
  let peak = 0;
  for (let i = 0; i < 200; i++) { e.play(pool[i % pool.length], { x: p.x + (i % 5), y: p.y + 1, z: 1, floor: p.floor, noOcc: true }); peak = Math.max(peak, e.voices.length); }
  return { active: e.voices.length, peak, max: e.maxVoices, stolen: e.stats.stolen - s0.stolen, culled: e.stats.culled - s0.culled, missing: e.stats.missing - s0.missing };
});
t('El motor limita las voces simultáneas (200 disparos seguidos)', poly.peak <= poly.max && poly.peak >= 20, JSON.stringify(poly));

// 9. volúmenes por grupo desde Ajustes
const vol = await page.evaluate(() => {
  const el = document.getElementById('rngVolMusic');
  el.value = '0.25'; el.dispatchEvent(new Event('input'));
  const e = window.__maze.game.audio.e;
  const saved = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /settings/i.test(k)) || '{}'));
  return { music: e.vol.music, saved: saved.volMusic };
});
t('El volumen de música se ajusta y se guarda', vol.music === 0.25 && vol.saved === 0.25, JSON.stringify(vol));

// 10. pausa
const pause = await page.evaluate(async () => {
  const g = window.__maze.game; g.pause();
  await new Promise((r) => setTimeout(r, 400));
  const a = { paused: g.audio.e.paused, sfx: +g.audio.e.groups.sfx.gain.value.toFixed(2) };
  g.resume();
  await new Promise((r) => setTimeout(r, 600));
  return { ...a, after: g.audio.e.paused };
});
t('La pausa silencia efectos y ambiente y los recupera', pause.paused && pause.sfx < 0.2 && !pause.after, JSON.stringify(pause));

// 11. pestaña oculta: el contexto se suspende y vuelve
const vis = await page.evaluate(async () => {
  const e = window.__maze.game.audio.e;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise((r) => setTimeout(r, 400));
  const a = e.ctx.state;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise((r) => setTimeout(r, 400));
  return { hidden: a, back: e.ctx.state };
});
t('Al cambiar de pestaña el audio se suspende y se reanuda', vis.hidden === 'suspended' && vis.back === 'running', JSON.stringify(vis));

// 12. ambiente por zona y subsuelo
const zone = await page.evaluate(async () => {
  const g = window.__maze.game, a = g.audio.amb;
  const z0 = a.zone;
  const beds = Object.entries(a.beds || {}).filter(([, h]) => h && h.target > 0.01).map(([k]) => k);
  return { z0, beds };
});
t('Ambiente del Área con capas activas', zone.z0 === 'glade' && zone.beds.length >= 2, JSON.stringify(zone));

// 13. indicadores visuales
const cues = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  g.soundCues = true;
  g.events.emit('creature.vocal', { x: p.x + 10, y: p.y, floor: p.floor, ev: 'roar', sp: 'bruto' });
  await new Promise((r) => setTimeout(r, 300));
  const n = document.querySelectorAll('#soundCues .sc-cue').length;
  g.soundCues = false;
  return n;
});
t('Indicador visual de sonido importante', cues >= 1, `marcas=${cues}`);

// 14. sonidos de criaturas por especie disponibles
const species = await page.evaluate(() => {
  const e = window.__maze.game.audio.e, out = {};
  for (const sp of ['comun', 'acechador', 'bruto', 'escupidor', 'palido', 'escarabajo', 'vaca']) out[sp] = ['growl', 'step', 'idle', 'hurt', 'death', 'attack'].reduce((n, ev) => n + e.files('cr.' + sp + '.' + ev).length, 0);
  return out;
});
t('Cada especie tiene su propio juego de sonidos', Object.values(species).every((n) => n >= 2), JSON.stringify(species));

const stats = await page.evaluate(() => ({ ...window.__maze.game.audio.e.stats, mb: +(window.__maze.game.audio.e.memoryUsed() / 1048576).toFixed(1), log: window.__maze.game.audio.music.log.map((l) => l.state || '★' + l.sting).join(' → ') }));
console.log('   estadísticas:', JSON.stringify(stats));
t('0 errores JS en la prueba de sonido', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} fallo(s)` : '\nTodo correcto');
process.exit(fails ? 1 : 0);
