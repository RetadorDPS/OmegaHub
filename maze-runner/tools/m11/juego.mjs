/* Misión 11 · capturas del JUEGO ORIGINAL con el arsenal nuevo.
   Arranca una partida de ensayo (no guarda ni toca ranuras), ejecuta un guion y hace capturas.
   Uso: node tools/m11/juego.mjs <carpeta> <guion.js>
     El guion es el cuerpo de una función async con: g (juego), R (render3d), inv (src/inventory.js),
     shot(nombre), frames(n), equip(id) (de la mochila de ensayo), wait(ms).
   Variables: BASE (http://127.0.0.1:8010), W, H, PROFILE (alto|medio|bajo), CLS (guerrero). */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
const [OUT, SCRIPT] = process.argv.slice(2);
const BASE = process.env.BASE || 'http://127.0.0.1:8010';
fs.mkdirSync(OUT, { recursive: true });
const body = fs.readFileSync(SCRIPT, 'utf8');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { const t = m.text(); if (!/fonts|favicon|supabase|GPU stall|WebGL/.test(t)) console.log('[consola]', t.slice(0, 300)); } });
await page.setViewport({ width: +(process.env.W || 1280), height: +(process.env.H || 720) });
await page.exposeFunction('__shot', async (name) => { await page.screenshot({ path: path.join(OUT, name + '.png') }); console.log('📸', name); });
await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
const res = await page.evaluate(async (body, prof, cls) => {
  localStorage.clear();
  const g = window.__maze.game, ui = window.__maze.ui;
  const inv = await import('/src/inventory.js');
  const frames = async (n = 2) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await g.startRun({ name: 'Ensayo', seedMode: 'manual', seed: 4242, difficulty: 'normal', sound: false, cls: cls || 'guerrero', trial: true, quality: 1 });
  g.skipIntro?.(true);
  ui._inRun = true; ui.showPanel(null);
  if (prof) g.renderer.setProfile(prof, { auto: false });
  await frames(6);
  const R = g.renderer;
  const equip = (id) => { const i = g.player.gear.bag.find((x) => x.def === id); if (!i) throw new Error('no está en la mochila: ' + id); return inv.equipFromBag(g, i.uid); };
  const shot = (n) => window.__shot(n);
  const fn = new (Object.getPrototypeOf(async function () {}).constructor)('g', 'R', 'inv', 'shot', 'frames', 'equip', 'wait', body);
  return await fn(g, R, inv, shot, frames, equip, wait);
}, body, process.env.PROFILE || '', process.env.CLS || '');
console.log('resultado:', JSON.stringify(res));
console.log(errors.length ? 'ERRORES: ' + errors.join(' | ') : 'sin errores de página');
await browser.close();
