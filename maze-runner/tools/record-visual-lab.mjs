// Graba el framebuffer a paso fijo, una muestra del movimiento, no una prueba de FPS.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const dir = fs.mkdtempSync(path.join(tmpdir(), 'calzada-'));
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 800, height: 480 }, hasTouch: true });
  const url = process.env.LAB_URL || 'http://127.0.0.1:8010/visual-lab.html';
  p.on('pageerror', (err) => {
    throw err;
  });
  for (const play of [false, true]) {
    await p.goto(url + (play ? '?play=1' : ''));
    await p.waitForFunction(() => window.initialized, null, { timeout: 90000 });
    await p.evaluate(async (play) => {
      window.hold = true;
      if (play) await lab.build({ cat: 5, index: 2, quality: 0 });
      else await lab.build({ cat: 7, index: 7, action: 7, quality: 0, view: 4 });
      lab.renderer.setPixelRatio(1);
      lab.renderer.setSize(800, 480, false);
    }, play);
    if (play) {
      await p.locator('#sprint').tap();
      const b = await p.locator('#joystick').boundingBox();
      await p.mouse.move(b.x + 54, b.y + 11);
      await p.mouse.down();
    }
    const n = play ? 54 : 24;
    for (let j = 0; j < n; j++) {
      const data = await p.evaluate(() => {
        lab.draw(1 / 12);
        return lab.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1];
      });
      fs.writeFileSync(path.join(dir, j + '.jpg'), Buffer.from(data, 'base64'));
    }
    if (play) {
      await p.mouse.up();
      assert.equal(await p.evaluate(() => lab.goals), 3);
    }
    const name = play ? 'recorrido' : 'arco';
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-framerate',
      '12',
      '-i',
      dir + '/%d.jpg',
      '-frames:v',
      String(n),
      '-c:v',
      'libx264',
      '-threads',
      '2',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      'docs/codex/visual-lab/' + name + '.mp4',
    ]);
    console.log(name, n);
  }
} finally {
  await browser.close();
}
