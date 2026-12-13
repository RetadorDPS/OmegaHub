import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 940 }, hasTouch: true });
const out = 'docs/codex/elite-visual-03/',
  errors = [];
const url = process.env.URL03 || 'http://127.0.0.1:8010/elite.html';
page.on('pageerror', (e) => {
  errors.push(e.message);
  console.log(e.message.slice(0, 200));
});
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text());
    console.log(m.text().slice(0, 258));
  }
});
await page.addInitScript(() => (window.hold = true));
const names = [
  'calzada',
  'rostro',
  'guerrero',
  'cabello',
  'armadura',
  'espada',
  'criatura',
  'jefe',
  'vegetacion',
  'arquitectura',
  'juego',
];
const want = (f) => !process.argv[2] || new RegExp(process.argv[2]).test(f);
async function capture(name, id, before, q, day, pose = 0) {
  if (!want(name)) return;
  const result = await page.evaluate(
    async ({ id, before, q, day, pose }) => {
      const a = lab03;
      if (id !== null) await a.load(id, before, q, day);
      a.pose(pose);
      await new Promise((r) => setTimeout(r, 240));
      a.draw(0.04);
      const { calls, triangles } = a.renderer.info.render;
      return { calls, triangles, img: a.renderer.domElement.toDataURL('image/jpeg', 0.934).split(',')[1] };
    },
    { id, before, q, day, pose },
  );
  console.log(name, result.calls, result.triangles);
  assert(result.img.length > 15000);
  fs.writeFileSync(out + name + '.jpg', Buffer.from(result.img, 'base64'));
  assert.deepEqual(errors, []);
}
try {
  await page.goto(url + '?q=0');
  await page.waitForFunction(() => window.lab03?.ready, null, { timeout: 45000 });
  await capture('movil', null, false, 0, false);
  for (let i = 1; i <= 10; i++)
    for (let old of [false, true]) await capture(names[i] + (old ? '-02' : '-03'), i, old, 2, true);
  await capture('equilibrada', 0, false, 1, false);
  await capture('elite', 0, false, 2, false);
  await capture('dia', 0, false, 2, true);
  if (want('combate')) {
    await page.evaluate(async () => {
      await lab03.load(0, false, 1, false);
      lab03.duel.reset();
    });
    await page.keyboard.down('KeyW');
    await page.keyboard.down('ShiftLeft');
    await page.evaluate(() => {
      for (let i = 0; i < 24; i++) lab03.step(0.05);
    });
    await page.keyboard.up('KeyW');
    await page.keyboard.press('KeyF');
    await page.evaluate(() => {
      for (let i = 0; i < 4; i++) lab03.step(0.04);
    });
    await capture('combate-1', null);
    await page.keyboard.down('KeyW');
    await page.evaluate(() => {
      for (let i = 0; i < 320 && lab03.duel.intro < 0.1; i++) {
        if (!(i % 6)) lab03.duel.strike();
        lab03.step(0.05);
      }
    });
    assert.equal(await page.evaluate(() => lab03.duel.index), 1);
    await page.keyboard.up('KeyW');
    await page.evaluate(() => {
      for (let i = 0; i < 31; i++) lab03.step(0.05);
    });
    await capture('combate-2', null);
    await page.keyboard.down('KeyW');
    await page.evaluate(() => {
      for (let i = 0; i < 200 && !lab03.duel.target.mark; i++) lab03.step(0.05);
    });
    await capture('combate-3', null);
    await page.evaluate(() => {
      for (let i = 0; i < 450 && !lab03.duel.final; i++) {
        if (i % 6 === 0) lab03.duel.strike();
        lab03.step(0.05);
      }
    });
    console.log(await page.evaluate(() => lab03.duel.final));
    assert.equal(await page.evaluate(() => lab03.duel.target.health), 0);
  }
} finally {
  await browser.close();
}
