// M13-B · Recorre el laboratorio de modelos (laboratorio.html): elige cada uno de los 65 modelos, prueba todas sus
// animaciones y guarda una captura por modelo (y por animación si CAPS=todas). Informe en <salida>/lab.json.
// Uso: node tools/m13b/lab-recorrido.mjs <salida> [filtro,filtro…]   (servidor en BASE, por defecto http://127.0.0.1:8010)
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
const [OUT = '/tmp/lab', FILTRO = ''] = process.argv.slice(2);
const BASE = process.env.BASE || 'http://127.0.0.1:8010';
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.setViewport({ width: +(process.env.W || 1280), height: +(process.env.H || 720) });
const errores = [];
page.on('pageerror', (e) => errores.push(String(e.message || e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') { const t = m.text(); if (!/favicon|fonts/.test(t)) errores.push(t.slice(0, 300)); } });
await page.goto(`${BASE}/laboratorio.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => window.__lab, { timeout: 180000 });
const ids = await page.evaluate(() => window.__lab.fichas.map((f) => f.id));
const informe = [];
for (const id of ids.filter((i) => FILTRO.split(',').some((q) => i.includes(q)))) {
  const e0 = errores.length;
  const r = await page.evaluate(async (id, todas) => {
    const L = window.__lab, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const fr = (n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    await L.elegir(id);
    for (let i = 0; i < 120 && L.estado().cargando; i++) await wait(100);
    const f = L.fichas.find((x) => x.id === id);
    const anims = [];
    // ¿qué animaciones tiene? (botones)
    const nombres = [...document.querySelectorAll('#anims button')].map((b) => b.textContent);
    for (const n of nombres) {
      L.animar(n);
      await fr(todas ? 40 : 12);
      anims.push(n);
      if (todas) await window.__shot?.(id + '__' + n);
    }
    // vuelve a la más representativa para la captura del modelo
    const rep = { arma: 'Combinación', fauna: 'Trote', humano: 'Andar', mochila: 'Andar', cofre: 'Abierto', criatura: 'Aletear' }[f.vista];
    if (rep && nombres.includes(rep)) L.animar(rep); else if (rep === 'Combinación' && nombres.includes('Tensado a tope')) L.animar('Tensado a tope'); else if (nombres.includes('Cubrirse')) L.animar('Cubrirse');
    await fr(30);
    await wait(300);
    // espera a que baje el GLB del arma, del cuerpo o del animal (lo que toque)
    for (let i = 0; i < 60; i++) { await wait(100); }
    return { ...L.estado(), vista: f.vista, estadoFicha: f.estado, anims };
  }, id, process.env.CAPS === 'todas');
  await page.screenshot({ path: path.join(OUT, id.replace(/[^\w.-]/g, '_') + '.png') });
  r.errores = errores.slice(e0);
  informe.push(r);
  console.log((r.error || r.errores.length ? '✗ ' : '✓ ') + id, r.vista, r.anims.length + ' anim', r.tris ? Math.round(r.tris) + ' tri' : '', r.calls + ' llamadas', r.error || '', r.errores.join(' | ').slice(0, 200));
}
fs.writeFileSync(path.join(OUT, 'lab.json'), JSON.stringify({ errores, informe }, null, 1));
const mal = informe.filter((r) => r.error || r.errores.length);
console.log(`\n${informe.length} modelos · ${informe.reduce((s, r) => s + r.anims.length, 0)} animaciones probadas · ${mal.length} con errores`);
await browser.close();
process.exit(mal.length ? 1 : 0);
