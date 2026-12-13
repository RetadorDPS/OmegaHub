import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const out = 'docs/codex/visual-lab/';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1360, height: 880 }, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 240));
});
const url = process.env.LAB_URL || 'http://127.0.0.1:8010/visual-lab.html';
await page.addInitScript(() => {
  window.hold = true;
});
async function open(play = false, hero = 3) {
  await page.goto(url + (play ? '?play=1&hero=' + hero : ''));
  await page.waitForFunction(() => window.initialized, null, { timeout: 90000 });
  await page.evaluate(() => (window.hold = true));
}
async function shot(name, state) {
  if (process.argv[2] && !new RegExp(process.argv[2]).test(name)) return;
  const result = await page.evaluate(async (state) => {
    if (state) await lab.build(state);
    lab.draw(0.04);
    const { triangles, calls } = lab.renderer.info.render;
    return { triangles, calls, data: lab.renderer.domElement.toDataURL('image/jpeg', 0.92).split(',')[1] };
  }, state);
  assert(result.triangles > 10 && result.data.length > 12000);
  fs.writeFileSync(out + name + '.jpg', Buffer.from(result.data, 'base64'));
  console.log(name, result.calls, result.triangles);
  if (errors.length) throw new Error(errors.join('\n'));
}
try {
  await open();
  for (let [cat, index] of [0, 2, 0, 0, 0, 0].entries()) {
    for (let old of [true, false])
      await shot('par' + cat + (old ? '-a' : '-b'), {
        cat,
        index,
        old,
        view: cat === 5 ? 0 : 4,
        light: cat === 5 ? 1 : 0,
      });
  }
  for (let index = 0; index < 6; index++) {
    await shot('rostro' + index, { cat: 0, index, view: 3 });
    await shot('cuerpo' + index, { cat: 0, index });
    await shot('perfil' + index, { cat: 0, index, view: 1 });
    await shot('dorso' + index, { cat: 0, index, view: 2 });
  }
  for (let style = 0; style < 3; style++) await shot('estilo' + style, { style, view: 4 });
  for (let index = 0; index < 10; index++) {
    await shot('arma' + index, { cat: 2, index });
    await shot('mano' + index, { cat: 2, index, wear: true, action: index === 6 ? 7 : 6, view: 4 });
  }
  for (let index = 0; index < 5; index++) {
    for (let view of [0, 1, 2]) await shot('atuendo' + index + '-' + view, { cat: 1, index, view });
    await shot('piezas' + index, { cat: 1, index, only: true, view: 4 });
  }
  for (let index = 0; index < 8; index++) await shot('fauna' + index, { cat: 3, index, view: 4 });
  for (let index = 0; index < 3; index++) await shot('jefe' + index, { cat: 4, index });
  for (let index = 0; index < 12; index++) await shot('gesto' + index, { cat: 7, index, action: index, view: 4 });
  for (let index = 0; index < 7; index++)
    await shot('mundo' + index, { cat: 5, index, light: [1, 5, 0, 5, 4, 1, 3][index] });
  for (let light = 0; light < 6; light++) await shot('luz' + light, { cat: 6, index: light, light });
  for (let quality = 0; quality < 3; quality++) await shot('calidad' + quality, { cat: 5, index: 2, quality });
  if (!process.argv[2] || new RegExp(process.argv[2]).test('juego')) {
    await open(true);
    await shot('juego');
    await page.keyboard.down('KeyW');
    await page.keyboard.down('ShiftLeft');
    await page.evaluate(() => {
      for (let i = 0; i < 43; i++) lab.step(0.1);
      lab.draw(0);
    });
    assert.equal(await page.evaluate(() => lab.goals), 3);
  }
  for (let hero = 0; hero < 6; hero++)
    if (!process.argv[2] || new RegExp(process.argv[2]).test('ruta' + hero)) {
      await open(true, hero);
      await shot('ruta' + hero);
    }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
