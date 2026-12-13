import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await p.addInitScript(() => (window.freeze04 = true));
  await p.goto('http://127.0.0.1:8010/arte.html?id=a04.bioma.01&q=0');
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
      'docs/codex/arte-04/paso.mp4',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  );
  for (let i = 0; i < 42; i++) {
    const data = await p.evaluate((i) => {
      Object.assign(art04.input, { z: i < 33 ? -1 : 0, jump: i === 13, hit: i === 34 });
      art04.draw(1 / 12);
      return art04.renderer.domElement.toDataURL('image/jpeg', 0.92).split(',')[1];
    }, i);
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  if ((await once(ff, 'close'))[0]) throw Error('ffmpeg');
} finally {
  await browser.close();
}
