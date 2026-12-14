import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  });
  p.setDefaultTimeout(75000);
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(String(e));
  });
  await p.route(/googleapis|gstatic|supabase/, (q) => q.abort());
  const index = 'http://127.0.0.1:8108/index.html';
  await p.goto(index);
  await p.waitForTimeout(1700);
  await p.screenshot({ path: '/tmp/menu08.png' });
  await p.evaluate(() => localStorage.setItem('test08', 'intacto'));
  await p.locator('#umbria08').tap();
  await p.locator('#hud').waitFor({ state: 'visible' });
  const baseline = await p.evaluate(() => JSON.stringify(localStorage));
  await p.locator('#bag').tap();
  await p.getByText('Arquero', { exact: true }).tap();
  await p.locator('#rate').tap();
  await p.locator('#fields select').first().selectOption('vara_cristal');
  await p.locator('#resume').tap();
  await p.locator('#mana').waitFor({ state: 'visible' });
  const client = await p.context().newCDPSession(p);
  const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  const pad = await p.locator('#pad').boundingBox();
  const start = { x: pad.x + pad.width / 2, y: pad.y + pad.height / 2 };
  await touch('touchStart', start);
  await touch('touchMove', { ...start, y: start.y - 42 });
  await p.waitForTimeout(1800);
  await touch('touchEnd');
  await p.locator('#attack').tap();
  await p.locator('#dodge').tap();
  await touch('touchStart', { x: 430, y: 144 });
  await touch('touchMove', { x: 498, y: 150 });
  await touch('touchEnd');
  await p.screenshot({ path: 'docs/codex/arte-08/tactil.jpg', quality: 94 });
  assert.equal(await p.evaluate(() => JSON.stringify(localStorage)), baseline);
  await p.locator('#bag').tap();
  await p.getByText('Volver al menú').tap();
  await p.waitForURL(index);
  assert.equal(await p.evaluate(() => localStorage.test08), 'intacto');
  assert.deepEqual(errors, []);
  console.log(
    'Menú, intro, selección de clase y equipo, perfil, joystick, ataque, esquiva, cámara, almacenamiento y retorno OK',
  );
} finally {
  await b.close();
}
