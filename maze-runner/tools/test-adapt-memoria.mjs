/* f7c4 · Memoria de la adaptación gráfica por dispositivo.
   Con la portada en vídeo el menú ya no calibra el equipo: la resolución dinámica
   aprendida (por perfil) y el perfil al que bajó «Automático» (7 días) se recuerdan
   para que la siguiente partida no empiece con unos segundos que el equipo no aguanta.
   Uso: servidor estático en :8010 · node tools/test-adapt-memoria.mjs */
import puppeteer from 'puppeteer-core';
const URL = process.env.URL || 'http://localhost:8010/index.html';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const t = (n, ok, x = '') => { console.log(`${ok ? '✅' : '❌'} ${n}${x ? ' — ' + x : ''}`); if (!ok) fails++; };
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 900, height: 420, deviceScaleFactor: 1 });
await p.setRequestInterception(true);
p.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
const st = () => p.evaluate(() => { const R = __maze.game.renderer; return { prof: R.profileName, auto: R.profileAuto, dyn: R.dynScale, mem: JSON.parse(localStorage.getItem('maze_adapt_v1') || '{}') }; });
const open = async (reload) => {
  if (reload) await p.reload({ waitUntil: 'load' }); else { await p.goto(URL, { waitUntil: 'load' }); await p.waitForNavigation({ waitUntil: 'load', timeout: 4000 }).catch(() => {}); }
  await p.waitForFunction(() => window.__maze && __maze.game && __maze.game.renderer); await wait(400);
};
await open(false);
await p.evaluate(() => localStorage.removeItem('maze_adapt_v1'));
await open(true);
const s0 = await st();
t('Equipo sin memoria: empieza a resolución completa', s0.dyn === 1 && s0.auto, JSON.stringify(s0));
// sesión 1: una partida en GL por software baja resolución (y en Automático, perfil)
await p.evaluate(() => document.getElementById('btnNewGame')?.click()); await p.type('#inpName', 'Prueba'); await p.click('#btnStart');
await p.waitForFunction(() => __maze.game.state === 'play', { timeout: 20000 });
await p.evaluate(() => __maze.game.skipIntro(true));
await p.waitForFunction(() => __maze.game.renderer.dynScale < 1, { timeout: 30000, polling: 500 }).catch(() => {});
const s1 = await st();
t('La partida baja la resolución y la recuerda', s1.dyn < 1 && s1.mem[s1.prof] === +s1.dyn.toFixed(2), JSON.stringify(s1));
// memoria simulada de un descenso de Automático hace 1 día y otro caducado
await p.evaluate(() => localStorage.setItem('maze_adapt_v1', JSON.stringify({ alto: 0.7, medio: 0.8, _auto: { p: 'medio', t: Date.now() - 864e5 } })));
await open(true);
const s2 = await st();
t('Sesión nueva: Automático empieza en el perfil recordado y su resolución', s2.prof === 'medio' && s2.dyn === 0.8, JSON.stringify(s2));
await p.evaluate(() => __maze.game.applySettings({ sound: false, gfx: 'alto' }));
const s3 = await st();
t('Perfil elegido a mano: no lo cambia la memoria de Automático', s3.prof === 'alto' && !s3.auto && s3.dyn === 0.7, JSON.stringify(s3));
await p.evaluate(() => __maze.game.applySettings({ sound: false, gfx: 'alto', gfxAdapt: false }));
const s4 = await st();
t('Sin adaptación: resolución completa', s4.dyn === 1, JSON.stringify(s4));
await p.evaluate(() => localStorage.setItem('maze_adapt_v1', JSON.stringify({ _auto: { p: 'bajo', t: Date.now() - 8 * 864e5 } })));
await p.evaluate(() => __maze.game.applySettings({ sound: false, gfx: 'auto', gfxAdapt: true }));
const s5 = await st();
t('Descenso de hace más de 7 días: caduca', s5.prof !== 'bajo', JSON.stringify(s5));
t('Sin errores de JS', errs.length === 0, errs[0] || '');
await b.close();
console.log(fails ? `\n${fails} fallo(s)` : '\nTodo OK');
process.exit(fails ? 1 : 0);
