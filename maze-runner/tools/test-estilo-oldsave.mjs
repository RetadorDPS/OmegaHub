/* Arte 10 · Una partida de la experiencia estilizada guardada con la versión publicada anterior
   se continúa con el código nuevo en el mismo origen: conserva su equipo y sus fichas y recibe
   el arsenal élite en «poseídos» (con aviso). Misma preparación que tools/test-oldsave.mjs
   (servidor en 8020 con /old = commit anterior y /new = este árbol).
   Uso: node tools/test-estilo-oldsave.mjs [http://localhost:8020] */
import puppeteer from 'puppeteer-core';
const BASE = process.argv[2] || 'http://localhost:8020';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.setViewport({ width: 960, height: 540 });
await p.goto(`${BASE}/old/estilo.html?slot=1&nuevo=1`);
await p.waitForFunction(() => window.lab && lab.G, { timeout: 300000 });
const a = await p.evaluate(() => { lab.G.S.fichas = 555; lab.G.equip('casco_cuero'); lab.G.save(); return { armor: { ...lab.G.p.armor }, wid: lab.G.p.wid, regalo: ['velaria', 'egida_pleamar', 'yelmo_pleamar', 'arnes_estuario', 'guanteletes_estuario', 'quijotes_estuario', 'escarpes_estuario'].every((id) => lab.G.owned?.has?.(id)) }; });
await p.goto(`${BASE}/new/estilo.html?slot=1`);
await p.waitForFunction(() => window.lab && lab.G, { timeout: 300000 });
await new Promise((r) => setTimeout(r, 2500));
const n = await p.evaluate(() => ({ armor: { ...lab.G.p.armor }, wid: lab.G.p.wid, fichas: lab.G.S.fichas, regalo: ['velaria', 'egida_pleamar', 'yelmo_pleamar', 'arnes_estuario', 'guanteletes_estuario', 'quijotes_estuario', 'escarpes_estuario'].every((id) => lab.G.owned.has(id)), aviso: /Estuario/.test(lab.G.msg) }));
let fail = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${info ? ' — ' + info : ''}`); if (!ok) fail++; };
check('Conserva el equipo puesto', JSON.stringify(n.armor) === JSON.stringify(a.armor) && n.wid === a.wid, JSON.stringify(n.armor));
check('Conserva las fichas', n.fichas === 555);
// EXP-01: si la versión «old» ya traía el arsenal élite (cualquier commit posterior al
// Arte 10), la partida ya lo tenía: se conserva y el aviso de regalo NO se repite
if (a.regalo) check('Conserva el arsenal élite que ya tenía (sin repetir el aviso de regalo)', n.regalo && !n.aviso);
else check('Recibe el arsenal élite con aviso', n.regalo && n.aviso);
check('Sin errores de página', !errs.length, errs.join(' | '));
await b.close();
process.exit(fail ? 1 : 0);
