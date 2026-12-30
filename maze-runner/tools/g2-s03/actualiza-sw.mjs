// G2 · A5 · abre el juego publicado con un perfil persistente (service worker incluido) y dice qué versión del sw controla la página.
// Uso: node tools/g2-s03/actualiza-sw.mjs <carpeta-perfil> [url]. Antes de publicar instala el sw viejo; después, la misma carpeta comprueba la actualización.
import puppeteer from 'puppeteer-core';
const dir = process.argv[2], url = process.argv[3] || 'https://maze-runner-laberinto.vercel.app/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', userDataDir: dir, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 120000 }).catch(() => {});
await new Promise((r) => setTimeout(r, 6000));
const r = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  const keys = await caches.keys();
  const sw = reg?.active ? await (await fetch(reg.active.scriptURL, { cache: 'no-store' })).text() : '';
  return { controla: !!navigator.serviceWorker.controller, cachés: keys, swActivo: (sw.match(/VERSION = '([^']+)'/) || [])[1], juego: !!window.__maze?.game, menu: !!document.getElementById('btnNewGame') };
});
console.log(JSON.stringify({ ...r, errores: errs.slice(0, 3) }));
await b.close();
