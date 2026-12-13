// Prueba de interfaz táctil con el reloj de simulación desacoplado del renderizador.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const url = process.env.URL03 || 'http://127.0.0.1:3003/';
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200));
});
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
const tap = (id) => page.locator('#' + id).tap({ timeout: 9500 });
const draw = async () => {
  await page.waitForFunction(() => window.lab03?.ready, null, { timeout: 60000 });
  await page.evaluate(() => lab03.draw(0.016));
  assert.deepEqual(errors, []);
};
await page.addInitScript(() => (window.hold = true));
try {
  if (url.endsWith('.html') && url.includes('Elite-03.html'))
    await page.route(/^https?:/, (route) => (route.request().url() === url ? route.continue() : route.abort()));
  await page.goto(url);
  await draw();
  assert(await page.evaluate(() => document.body.scrollWidth === innerWidth));
  await page.screenshot({ path: '/tmp/elite-ui.png' });
  await tap('run');
  const box = await page.locator('#pad').boundingBox(),
    cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: box.x + box.width * 0.5, y: box.y + 13 }],
  });
  const y = await page.evaluate(() => {
    for (let k = 0; k < 20; k++) lab03.step(0.05);
    return lab03.duel.p.y;
  });
  assert(y < 4);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await tap('attack');
  assert(
    await page.evaluate(() => {
      lab03.step(0.05);
      return !!lab03.duel.p.atk;
    }),
  );
  await tap('reset');
  await tap('jump');
  assert(
    await page.evaluate(() => {
      lab03.step(0.05);
      return lab03.duel.p.z > 0 && lab03.duel.p.y === 8;
    }),
  );
  await tap('stats');
  await tap('clear');
  await tap('close');
  const size = () => page.evaluate(() => lab03.scene.children.filter((c) => c.isLight).length);
  const n = await size();
  await tap('sun');
  await tap('sun');
  assert.equal(await size(), n);
  await tap('inspect');
  await draw();
  await page.locator('#view').selectOption({ index: 4 });
  await draw();
  await tap('old');
  await draw();
  assert.match(await page.locator('#caption').textContent(), /Lab 02/);
  await page.setViewportSize({ width: 844, height: 390 });
  await tap('inspect');
  await draw();
  await page.locator('#quality').selectOption({ index: 1 });
  await draw();
  await page.screenshot({ path: '/tmp/elite-landscape.png' });
  console.log(
    'OK',
    url,
    '390×844, 844×390 · joystick, carrera, ataque, reinicio, salto, panel, luz, inspección, Lab 02 y calidad',
  );
} finally {
  console.log(errors);
  await browser.close();
}
