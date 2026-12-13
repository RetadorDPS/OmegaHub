import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage({
    serviceWorkers: 'block',
    viewport: { width: 900, height: 420 },
    reducedMotion: 'reduce',
  });
  p.setDefaultTimeout(200000);
  await p.route(/googleapis|gstatic|supabase/, (q) => q.abort());
  await p.goto('http://127.0.0.1:8010/MazeRunner.html?diagnostico05=1');
  await p.waitForFunction(() => window.__maze?.game?.renderer?.spriteTex.battery.userData.supply06);
  const result = await p.evaluate(() => {
    const r = __maze.game.renderer;
    const sample = (dt, count) => {
      for (let i = 0; i < count; i++) {
        r._lastT = performance.now() - dt;
        r._adaptResolution();
      }
      return { dyn: r.dynScale, stats: JSON.parse(localStorage.getItem('maze_adapt_v1') || '{}') };
    };
    return {
      embedded: window.__mrSingleFile.files,
      profile: r.profileName,
      pause: sample(1800, 64),
      slow: sample(50, 56),
    };
  });
  console.log(JSON.stringify(result));
  assert.equal(result.pause.dyn, 1);
  assert.ok(result.slow.dyn < 1);
  assert.equal(+result.slow.dyn.toFixed(2), result.slow.stats[result.profile]);
} finally {
  await b.close();
}
