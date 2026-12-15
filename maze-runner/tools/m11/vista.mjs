import puppeteer from 'puppeteer-core';
const [, , n = 'abismo', out = 'vista.png', extra = '', base = process.env.BASE || 'http://127.0.0.1:8010'] = process.argv;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 700 });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
await p.goto(`${base}/tools/m11/vista.html?n=${n}&${extra}`); await p.waitForFunction(() => window.ok, { timeout: 90000 });
await new Promise((r) => setTimeout(r, 1500));
console.log(await p.title());
await p.screenshot({ path: out }); await b.close();
