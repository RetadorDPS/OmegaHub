import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 1152, height: 648 }, serviceWorkers: 'block' });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(180000);
  await p.route(/googleapis|gstatic|supabase/, (q) => q.abort());
  await p.goto('http://127.0.0.1:8010/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelector('#portada06 video')?.currentTime > 0.55);
  const stats = () =>
    p.evaluate(() => {
      let g = __maze.game;
      return {
        frame: g.renderer.renderer.info.render.frame,
        world: !!g.attract?.world,
        video: document.querySelector('video')?.currentTime,
      };
    });
  const start = await stats();
  await p.screenshot({ path: 'docs/codex/arte-06/cine.jpg', quality: 94 });
  await p.waitForTimeout(2950);
  const end = await stats();
  console.log({ start, end });
  assert.equal(start.frame, end.frame);
  assert.equal(start.world, false);
  assert.notEqual(start.video, end.video);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.waitForFunction(
    () =>
      !document.querySelector('#portada06 video') && !!document.querySelector('#portada06 img')?.naturalWidth,
  );
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.waitForFunction(() => document.querySelector('#portada06 video')?.currentTime > 0.1);
  await p.evaluate(() => {
    __maze.game.attract.setMode('off');
  });
  assert.equal(await p.locator('#portada06 video').count(), 0);
  assert.deepEqual(errors, []);
  console.log('OK · portada, cartel y preferencia de movimiento');
} finally {
  await browser.close();
}
