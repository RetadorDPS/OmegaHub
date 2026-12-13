// Cada imagen la produce el canvas WebGL. El vídeo reproduce el tiempo simulado, no mide FPS.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const dir = fs.mkdtempSync(join(tmpdir(), 'nacar-'));
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 768, height: 480 } });
const url = process.env.URL03 || 'http://127.0.0.1:8010/elite.html';
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200));
});
await page.addInitScript(() => (window.hold = true));
let count = 0;
try {
  await page.goto(url + '?q=0');
  await page.waitForFunction(() => window.lab03?.ready, null, { timeout: 60000 });
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  for (let i = 0; i < 164; i++) {
    const result = await page.evaluate((i) => {
      const a = lab03;
      for (let j = 0; j < 2; j++) {
        if (i > 10 && j === 0 && i % 3 === 0) a.duel.strike();
        a.step(0.05);
      }
      if ((i >= 32 && i < 44) || (i >= 65 && i < 89) || (i >= 108 && i < 145)) return null;
      a.draw(0);
      return {
        frame: a.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1],
        phase: a.duel.index,
        hp: a.duel.target.health,
      };
    }, i);
    if (!result) continue;
    if (i % 10 === 0) console.log(i, result.phase, result.hp);
    fs.writeFileSync(join(dir, String(count++).padStart(4, '0') + '.jpg'), Buffer.from(result.frame, 'base64'));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-framerate',
  '10',
  '-i',
  join(dir, '%04d.jpg'),
  '-c:v',
  'libx264',
  '-preset',
  'medium',
  '-crf',
  '17',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
  'docs/codex/elite-visual-03/duelo.mp4',
]);
console.log(dir, count);
