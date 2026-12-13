import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
const lote2 = process.env.LOTE === '2';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  p.setDefaultTimeout(180000);
  await p.addInitScript(() => (window.freeze04 = true));
  await p.goto('http://127.0.0.1:8010/arte.html?id=a04.salvaje.01&q=0');
  await p.waitForFunction(() => window.art04?.ready, null, { timeout: 150000 });
  await p.waitForTimeout(800);
  const ff = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      '12',
      '-i',
      '-',
      '-threads',
      '2',
      '-pix_fmt',
      'yuv420p',
      '-vcodec',
      'libx264',
      '-movflags',
      '+faststart',
      lote2 ? 'docs/codex/arte-05/lote2/colosos.mp4' : 'docs/codex/arte-05/movimiento.mp4',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  );
  for (const [id, yaw, pitch, pose, zoom] of lote2
    ? [
        ['guardian.01', 0.4, 0.13, 3, 1.25],
        ['guardian.02', 1.08, 0.14, 1, 1.38],
        ['guardian.03', 0.38, 0.16, 2, 1.32],
        ['guardian.04', 0.55, 0.55, 3, 1.26],
      ]
    : [
        ['salvaje.01', 1.18, 0.07, 1, 1.14],
        ['alfa.06', 0.8, 0.37, 3, 1.19],
        ['guardian.02', 1.08, 0.14, 1, 1.1],
        ['guardian.04', 0.3, 0.3, 3, 1.1],
      ]) {
    await p.evaluate(
      ([id, yaw, pitch, pose, zoom]) => art04.show('a04.' + id, { q: 0, yaw, pitch, pose, zoom }),
      [id, yaw, pitch, pose, zoom],
    );
    for (let i = 0; i < 30; i++) {
      const data = await p.evaluate(() => {
        art04.draw(1 / 12);
        return art04.renderer.domElement.toDataURL('image/jpeg', 0.92).split(',')[1];
      });
      if (!ff.stdin.write(Buffer.from(data, 'base64'))) await once(ff.stdin, 'drain');
    }
  }
  ff.stdin.end();
  if ((await once(ff, 'close'))[0]) throw Error('ffmpeg');
} finally {
  await browser.close();
}
