import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1040 }, hasTouch: true });
const errors = [];
const requested = [];
page.on('request', (req) => requested.push(new URL(req.url()).pathname));
const out = process.env.OUT03 || 'docs/codex/elite-visual-03/';
const url = process.env.URL03 || 'http://127.0.0.1:8010/elite.html';
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text());
    console.error(m.text().slice(0, 1000));
  }
});
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
await page.addInitScript(() => (window.hold = true));
const ready = () => page.waitForFunction(() => window.lab03?.ready, null, { timeout: 60000 });
async function capture(file) {
  const r = await page.evaluate(async () => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    lab03.draw(0.04);
    const { calls, triangles } = lab03.renderer.info.render;
    let actor = 0,
      meshes = 0;
    lab03.hero?.obj.traverseVisible((o) => {
      if (o.isMesh) {
        meshes++;
        actor += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
      }
    });
    return {
      calls,
      triangles,
      actor,
      meshes,
      img: lab03.renderer.domElement.toDataURL('image/jpeg', 0.946).split(',')[1],
    };
  });
  const img = r.img;
  delete r.img;
  console.log(file, r);
  assert.deepEqual(errors, []);
  if (file) fs.writeFileSync(out + file + '.jpg', Buffer.from(img, 'base64'));
  return r;
}
try {
  await page.goto(url + '?q=2&view=1&day');
  await ready();
  await capture('yelmo');
  await page.evaluate(() => lab03.load(3));
  await capture('yelmo-perfil');
  await page.evaluate(() => lab03.load(4));
  await capture('yelmo-arnes');
  await page.evaluate(() => lab03.load(2));
  await capture('yelmo-cuerpo');
  await page.evaluate(() => lab03.load(1, false, 0));
  await capture('yelmo-movil');
  await page.setViewportSize({ width: 960, height: 620 });
  const rows = [];
  for (const q of [0, 1, 2]) {
    for (const helmet of [true, false]) {
      requested.length = 0;
      await page.goto(url + '?q=' + q + (helmet ? '' : '&sinCasco'));
      await ready();
      const row = await capture(q === 0 && helmet ? 'yelmo-juego' : null);
      const extras = requested.filter((x) => /\/(face|helm|skin)[-.]/.test(x));
      const lod = q === 0 || (!helmet && q === 1) ? '-m' : '';
      const model = 'elite/' + (helmet ? 'helm' : 'face') + lod + '.glb';
      assert(extras.some((x) => x.endsWith(model)));
      assert(!extras.some((x) => (helmet ? /\/(face|skin)[-.]/.test(x) : /\/helm[-.]/.test(x))));
      const bytes = extras.reduce((n, f) => n + fs.statSync('elite/' + f.split('/').pop()).size, 0);
      rows.push({ q, helmet, ...row, extras, bytes });
    }
    for (const field of ['actor', 'meshes', 'triangles', 'calls', 'bytes'])
      assert(rows.at(-2)[field] < rows.at(-1)[field]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const tap = async (id) => {
    await page.tap('#' + id);
    await ready();
  };
  await tap('inspect');
  await tap('helm');
  await capture(null);
  assert.equal(await page.textContent('#helm'), 'Quitar casco');
  await tap('inspect');
  assert(await page.evaluate(() => !!lab03.hero.head.getObjectByName('Pleamar')));
  await page.evaluate(async () => {
    await lab03.load(0, false, 0);
    lab03.duel.reset();
  });
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  await page.evaluate(() => {
    for (let i = 0; i < 32; i++) lab03.step(0.05);
    lab03.duel.strike();
    lab03.step(0.08);
  });
  await capture('yelmo-duelo');
  await page.evaluate(() => {
    for (let i = 0; i < 400 && !lab03.duel.final; i++) {
      if (i % 6 === 0) lab03.duel.strike();
      lab03.step(0.05);
    }
  });
  assert.equal(await page.evaluate(() => lab03.duel.final), 'La esclusa queda libre');
  fs.writeFileSync(out + 'yelmo.json', JSON.stringify(rows, null, 2) + '\n');
  console.log('OK: entrada, conmutación táctil, tres perfiles y victoria');
} finally {
  await browser.close();
}
