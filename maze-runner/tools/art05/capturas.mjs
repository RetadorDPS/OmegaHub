import { chromium } from 'playwright-core';
import fs from 'node:fs';
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage({ viewport: { width: 1512, height: 880 } });
  p.setDefaultTimeout(180000);
  p.on('pageerror', console.error);
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 320));
  });
  await p.addInitScript(() => (window.freeze04 = true));
  await p.goto('http://127.0.0.1:' + (process.env.PORT || 8010) + '/arte.html?q=0');
  await p.waitForFunction(() => window.art04?.ready, null, { timeout: 60000 });
  for (const command of process.argv.slice(2)) {
    const [id, label, opts] = command.split('/');
    const path =
      'docs/codex/arte-05/' +
      (['2', '3', '4'].includes(process.env.LOTE) ? 'lote' + process.env.LOTE + '/' : '') +
      (label || id) +
      '.jpg';
    await p.evaluate(([id, opts]) => art04.show('a04.' + id, opts), [id, JSON.parse(opts || '{}')]);
    const options = JSON.parse(opts || '{}');
    await p.waitForTimeout(450);
    if (options.time)
      await p.evaluate((t) => {
        for (let i = 0; i < t; i += 0.04) art04.subject.tick?.(i, 3);
        art04.draw(t);
      }, options.time);
    const [data, tri, calls] = await p.evaluate(() => {
      art04.draw(0.05);
      let r = art04.renderer;
      return [
        r.domElement.toDataURL('image/jpeg', 0.93).split(',')[1],
        r.info.render.triangles,
        r.info.render.calls,
      ];
    });
    fs.writeFileSync(path, Buffer.from(data, 'base64'));
    console.log(path, tri, calls);
  }
} finally {
  await b.close();
}
