import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 393, height: 820 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  });
  const out = 'docs/codex/arte-04/',
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => (window.freeze04 = true));
  await page.goto('http://127.0.0.1:8010/arte.html?id=a04.traje.17&q=0');
  const ready = () => page.waitForFunction(() => window.art04?.ready, null, { timeout: 120000 });
  await ready();
  assert.equal(
    await page.evaluate(
      () =>
        performance.getEntriesByType('resource').filter((r) => r.name.match(/art04\/(face|dama|fibras)/)).length,
    ),
    0,
  );
  await page.waitForTimeout(600);
  await page.evaluate(() => art04.draw(0.05));
  await page.locator('#menu').tap();
  await page.screenshot({ path: out + 'menu.jpg', quality: 92 });
  await page.locator('#cat').selectOption({ label: 'Biomas' });
  await ready();
  await page.locator('#menu').tap();
  await page.locator('#run').tap();
  const stick = await page.locator('#stick').boundingBox();
  const touch = await page.context().newCDPSession(page);
  const pt = { x: stick.x + stick.width / 2, y: stick.y + 8 };
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
  const z = await page.evaluate(() => {
    art04.draw(0.067);
    return art04.subject.p.z;
  });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.ok(z < 8);
  await page.locator('#jump').tap();
  await page.evaluate(() => art04.draw(0.07));
  assert.ok(await page.evaluate(() => art04.subject.p.y > 0));
  await page.screenshot({ path: out + 'movil.jpg', quality: 93 });
  assert.deepEqual(errors, []);
  console.log(
    'Visor cerrado sin GLB de cara, menú, palanca, carrera y salto táctil correctos en Chromium emulado',
  );
} finally {
  await browser.close();
}
