import { chromium } from 'playwright-core';
import { World } from '../../src/world.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const out = process.env.OUT06 || 'docs/codex/arte-06/';
fs.mkdirSync(out, { recursive: true });
const single = process.argv.includes('--archivo');
const before = process.argv.includes('--antes'),
  only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const base = before ? 'antes-' : '',
  seed = 4242;
const w = new World(seed, true, 1);
const shots = { area: [187, 199, 0.35, 0.09, 0] };
for (const [i, h] of w.decor.huts.entries()) {
  const north = h.door === 'n';
  const key = ['lonja', 'brann', 'mara', 'teo', 'silas'][i];
  if (!before)
    shots[key + '-interior'] = [
      h.x0 + h.w / 2 + (north ? 0.93 : -0.93),
      h.y0 + (north ? h.h - 2.37 : 2.37),
      north ? Math.PI / 2 + 0.24 : -Math.PI / 2 + 0.24,
      0.105,
      0,
      0.75,
    ];
  shots[key] = [
    h.x0 + (h.w >> 1),
    h.y0 + (north ? 1.8 : h.h - 1.8),
    north ? Math.PI / 2 : -Math.PI / 2,
    0.095,
    0,
  ];
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 768 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(480000);
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on('console', (m) => {
    if (/THREE|Error|WebGL:|area.oficio/.test(m.text())) console.log(m.text().slice(0, 200));
  });
  await page.route(/googleapis|gstatic|supabase/, (q) => q.abort());
  if (process.argv.includes('--fija')) await page.emulateMedia({ reducedMotion: 'reduce' });
  page.on('requestfailed', (q) => {
    if (q.url().includes('127.0.0.1')) console.log('fallo', q.url());
  });
  page.on('domcontentloaded', () => console.log('DOM'));
  await page.goto(
    'http://127.0.0.1:' +
      (before ? 8606 : 8010) +
      (single ? '/MazeRunner.html' : '/index.html') +
      '?diagnostico05=1',
  );
  console.log('cargado');
  await page.waitForFunction(() => !!window.__maze?.game);
  console.log('listo');
  if (before) {
    await page.waitForFunction(() => window.__maze.game.attract?.t > 0 || window.__maze.game.attract?._drawn);
    await page.evaluate(() => {
      __maze.game.renderer.renderAttract = () => 0;
    });
  } else if (!single && !process.argv.includes('--fija'))
    await page.waitForFunction(() => document.querySelector('#portada06 video')?.currentTime > 0.4);
  console.log('captura');
  await page.screenshot({ path: out + base + 'menu.jpg', quality: 92 });
  console.log('menu', await page.evaluate(() => __maze.game.renderer.renderer.info.render));
  await page.evaluate(async (seed) => {
    const g = __maze.game;
    await g.startRun({
      name: 'Atalaya',
      seedMode: 'manual',
      seed,
      quality: 1,
      difficulty: 'normal',
      sound: false,
      cls: 'guerrero',
    });
    g.skipIntro(true);
    g.pause();
    g.isNight = false;
    g.cycleT = 250;
    g.player.flashOn = false;
    const r = g.renderer,
      render = r.render.bind(r);
    r.render = () => {};
    window.draw06 = () => {
      r._dt = 0.04;
      render(g);
    };
    draw06();
  }, seed);
  await page.waitForFunction(() =>
    ['brann', 'silas', 'mara', 'teo'].every(
      (id) => __maze.game.renderer.vendorModels.get(id).g.userData.face05,
    ),
  );
  console.log('partida');
  if (single) {
    const files = await page.evaluate(() => window.__mrSingleFile?.files);
    assert.ok(files > 100);
    console.log('Autónomo', files, 'recursos y cuatro retratos');
  }
  const file = out + base + 'vistas.json',
    rows = only.length && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
  for (const [name, pose] of Object.entries(shots)) {
    if (only.length && !only.includes(name)) continue;
    await page.evaluate(([x, y, dir, pitch, z, zoom = 1]) => {
      const g = __maze.game,
        r = g.renderer;
      Object.assign(g.player, { x, y, dir, pitch, z, body: dir, floor: 0, crouch: false, vz: 0 });
      if (g.world.circleBlocked(0, x, y, 0.25) && !z) throw Error('Punto ocupado ' + [x, y]);
      r.camDistMul = zoom;
      r._camZ = z;
      r._camPos = null;
      r._armDir = null;
      r._camD = undefined;
      // Dos actualizaciones para estabilizar cámara y streaming. Sólo se envía
      // el plano definitivo a la GPU de pruebas.
      const submit = r.renderer.render;
      r.renderer.render = () => {};
      draw06();
      for (let i = 0; i < 5; i++) r.pk3d?.update(g, 1, r.camera);
      draw06();
      r.renderer.render = submit;
    }, pose);
    console.log(
      name,
      await page.evaluate(() =>
        __maze.game.renderer.props.oficios?.rooms.map((r) => [r.key, !!r.job, !!r.node]),
      ),
    );
    if (!before && name !== 'area')
      await page.waitForFunction(
        (key) =>
          __maze.game.renderer.props.oficios.rooms.some(
            (s) =>
              s.key === key && s.node && (key === 'brann' || s.node.getObjectByName('tejido06')?.visible),
          ),
        name.split('-')[0],
        { timeout: 240000, polling: 150 },
      );
    await page.waitForTimeout(380);
    const [jpg, stats] = await page.evaluate(() => {
      const g = __maze.game,
        r = g.renderer;
      draw06();
      return [
        r.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1],
        { ...r.frameInfo, camera: r.camera.position.toArray(), ...r.courts?.stats },
      ];
    });
    fs.writeFileSync(out + base + name + '.jpg', Buffer.from(jpg, 'base64'));
    rows[name] = { pose, ...stats };
    fs.writeFileSync(file, JSON.stringify(rows, null, 2));
    console.log(name, stats.calls, stats.tris);
  }
  assert.ok(await page.evaluate(() => !document.getElementById('portada06')));
  if (!before) {
    const report = await page.evaluate(() => {
      const g = __maze.game,
        r = g.renderer;
      const anchors = r.props.oficios.rooms.map(({ id, vendor, entry, work, focus, visit }) => ({
        id,
        vendor,
        entry,
        work,
        focus,
        visit,
      }));
      r.props.oficios.update({ floor: 1 }, 1);
      if (r.props.oficios.rooms.some((s) => s.node || s.job)) throw Error('Carga residual');
      g.quit();
      return anchors;
    });
    fs.writeFileSync(out + 'anclajes.json', JSON.stringify(report, null, 2));
    await page.waitForFunction(() => !!document.querySelector('#portada06 img')?.naturalWidth);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
