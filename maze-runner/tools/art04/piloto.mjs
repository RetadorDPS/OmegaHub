import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const out = 'docs/codex/arte-04/',
  proof = [];
try {
  for (const pilot of [true, false]) {
    const p = await b.newPage({ viewport: { width: 960, height: 620 }, serviceWorkers: 'block' });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on('console', (m) => {
      if (/Piloto|Traje|TypeError/.test(m.text())) console.log(m.text().slice(0, 200));
    });
    await p.route(/googleapis|gstatic|supabase/, (r) => r.abort());
    await p.goto('http://127.0.0.1:8010/index.html' + (pilot ? '?arte04=1' : ''));
    await p.waitForFunction(() => window.__maze?.game, null, { timeout: 120000 });
    const row = await p.evaluate(async (pilot) => {
      const g = __maze.game,
        r = g.renderer;
      await g.startRun({
        name: 'Prueba',
        seedMode: 'manual',
        seed: 4242,
        quality: 1,
        sound: false,
        difficulty: 'normal',
        cls: 'guerrero',
      });
      g.skipIntro(true);
      g.pause();
      const i = await import('./src/inventory.js'),
        w = g.world,
        p = g.player;
      const site = r.art04?.site || { x: 207, y: 105 };
      if (!!r.art04 !== pilot || !site)
        throw Error('piloto ' + JSON.stringify([site, w.seed, w.doors[0], !!r.art04]));
      i.equipNew(g, i.makeInstance(p, 'espada_bronce', { rar: 'comun', from: 'vitrina' }));
      Object.assign(p, {
        weapon: 'machete',
        dir: -Math.PI / 2,
        body: -Math.PI / 2,
        x: site.x,
        y: site.y + 2.76,
        pitch: 0,
      });
      g.isNight = false;
      g.cycleT = 250;
      const render = r.render.bind(r);
      r.render = () => {};
      window.draw04 = () => {
        r._dt = 0.016;
        render(g);
      };
      draw04();
      return {
        pilot,
        site,
        blade: p.bladeId,
        shield: p.shieldId,
        seed: w.seed,
        sector: w.region[0][site.y * w.W + site.x],
        blocked: w.pk.blocked(0, site.x, site.y, 0.23, { who: 'player', z: 0 }),
        vault: w.pk.probe(0, site.x, site.y + 0.84, 0, -1, 0, () => true)?.act,
        region: w.region[0].reduce((a, c) => (Math.imul(a, 31) + c) | 0, 0),
      };
    }, pilot);
    console.log(row);
    if (pilot) await p.waitForFunction(() => __maze.game.renderer.art04?.ready, null, { timeout: 200000 });
    await p.waitForFunction(() => __maze.game.renderer.charGroup?.userData.actor, null, { timeout: 200000 });
    if (!pilot)
      assert.equal(
        await p.evaluate(
          () => performance.getEntriesByType('resource').filter((r) => r.name.includes('/art04/')).length,
        ),
        0,
      );
    const [data, stats] = await p.evaluate(() => {
      const g = __maze.game,
        r = g.renderer;
      draw04();
      draw04();
      return [r.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1], r.frameInfo];
    });
    fs.writeFileSync(out + (pilot ? 'piloto' : 'original') + '.jpg', Buffer.from(data, 'base64'));
    proof.push({ ...row, stats, errors });
    await p.close();
    assert.equal(row.blocked, pilot);
    assert.equal(row.sector, 1);
    assert.equal(errors.length, 0);
  }
  assert.equal(proof[0].region, proof[1].region);
  assert.equal(proof[0].vault, 'vault');
  fs.writeFileSync(out + 'piloto.json', JSON.stringify(proof, null, 2));
} finally {
  await b.close();
}
