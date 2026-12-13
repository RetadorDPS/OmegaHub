import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const out = 'docs/codex/arte-05/lote3/';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const tab = await browser.newPage({ viewport: { width: 1200, height: 720 }, serviceWorkers: 'block' });
  const errors = [];
  tab.setDefaultTimeout(180000);
  tab.setDefaultNavigationTimeout(180000);
  tab.on('console', (m) => {
    if (/reserva|THREE|Error/.test(m.text())) console.log(m.text().slice(0, 200));
  });
  tab.on('response', (r) => {
    if (/05.glb/.test(r.url())) console.log(r.url(), r.status());
  });
  tab.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await tab.route(/googleapis|gstatic|supabase/, (r) => r.abort());
  const old = process.argv.includes('--antes');
  await tab.goto('http://127.0.0.1:' + (old ? 8053 : 8010) + '/index.html?diagnostico05=1');
  await tab.waitForFunction(() => window.__maze?.diagnostico05, null, { timeout: 180000 });
  const proof = await tab.evaluate(async () => {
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
    const p = g.player,
      w = g.world,
      i = await import('./src/inventory.js');
    const render = r.render.bind(r);
    r.render = () => {};
    window.draw05 = () => {
      r._dt = 0.035;
      render(g);
    };
    p.flashOn = false;
    g.isNight = false;
    g.cycleT = 250;
    const base = r._updateCamera.bind(r);
    const gl = r.renderer,
      orig = gl.renderBufferDirect.bind(gl);
    window.groups = {};
    gl.renderBufferDirect = (camera, scene, geometry, mat, obj, group) => {
      let k = obj;
      const tags = new Map([
        [r.props?.root, 'Acampada'],
        [r.charGroup, 'Jugador'],
        [r.floorGroups?.[0], 'Muros'],
        ...[...r.vendorModels].map(([id, m]) => [m.g, id]),
      ]);
      while (k.parent && k.parent !== r.scene && !tags.has(k)) k = k.parent;
      const label = tags.get(k) || k.name || k.type;
      const key = label + ' / ' + (obj.name || mat.name || geometry.type);
      const prev = gl.info.render.triangles;
      orig(camera, scene, geometry, mat, obj, group);
      const e = (groups[key] ??= { calls: 0, tri: 0 });
      e.calls++;
      e.tri += gl.info.render.triangles - prev;
    };
    window.point = (name, a) => {
      r._updateCamera = base;
      const { x, y } = w.decor.campfire;
      let [u, v, d, h] = a;
      window.visitor = null;
      if (name.startsWith('fauna-') || name.startsWith('detalle-')) {
        const id = name.split('-')[1],
          e = g.grievers.find((x) => x.spec === id && x.floor === 0);
        if (!e || !g.wx._unpark(e)) throw Error('Sin aparición ' + id);
        window.visitor = e;
        const angle =
          Array.from({ length: 24 }, (_, j) => (j * Math.PI) / 12).find((t) =>
            Array.from({ length: 17 }, (_, j) => 0.5 + j * 0.5).every(
              (n) => !w.circleBlocked(0, e.x + n * Math.cos(t), e.y + n * Math.sin(t), 0.34),
            ),
          ) ?? 0;
        const dx = Math.cos(angle),
          dz = Math.sin(angle);
        d = angle + Math.PI - 0.18;
        u = e.x + 4 * dx;
        v = e.y + 4 * dz;
        h = -0.23;
        Object.assign(e, { fx: Math.cos(angle + 1.12), fy: Math.sin(angle + 1.12), posture: 'warn' });
        if (name.startsWith('detalle-')) {
          const k = { oso: 1.55, lince: 0.86, zorro: 0.79 }[id] || 1;
          r._updateCamera = (game) => {
            base(game);
            r.camera.position.set(e.x + 3.46 * k * dx, 0.99 * k, e.y + 3.46 * k * dz);
            r.camera.lookAt(e.x, k * 0.562, e.y);
            r.camera.fov = 32;
            r.camera.updateProjectionMatrix();
            r.charGroup.visible = false;
          };
        }
      }
      if (name === 'fogata') {
        r._updateCamera = (game) => {
          base(game);
          r.camera.position.set(x - 6, 3.8, y - 6);
          r.camera.lookAt(x + 2, 1.25, y + 0.8);
          r.camera.fov = 56;
          r.camera.updateProjectionMatrix();
          r.charGroup.visible = false;
        };
      }
      Object.assign(p, { x: u, y: v, body: d, dir: d, pitch: h, floor: 0 });
      draw05();
      for (let i = 0; i < 5; i++) r.pk3d?.update(g, 1, r.camera);
      draw05();
      return { x: u, y: v, dir: d, cid: visitor?.cid, region: w.regionAt(0, u, v) };
    };
    draw05();
    return { seed: w.seed, rows: {} };
  });
  await tab.waitForFunction(
    () =>
      ['brann', 'silas', 'teo', 'mara'].every((id) => __maze.game.renderer.vendorModels.get(id).g.userData.face05),
    null,
    { timeout: 210000 },
  );
  const file = out + (old ? 'antes' : 'ahora') + '.json';
  const route = JSON.parse(fs.readFileSync(out + 'ruta.json'));
  if (!old)
    for (const id of ['zorro', 'lince', 'oso']) {
      route['fauna-' + id] = [];
      route['detalle-' + id] = [];
    }
  const filter = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (filter.length && fs.existsSync(file)) proof.rows = JSON.parse(fs.readFileSync(file)).rows;
  for (const [name, a] of Object.entries(route)) {
    if (filter.length && !filter.includes(name)) continue;
    const point = await tab.evaluate(([id, pos]) => window.point(id, pos), [name, a]);
    if (point.cid) {
      await tab.waitForFunction(() => !!__maze.game.renderer.gModels.get(visitor)?.wild, null, { timeout: 50000 });
      await tab.evaluate(() => {
        __maze.game.renderer.gModels.get(visitor).heading = Math.atan2(visitor.fy, visitor.fx);
        draw05();
      });
    }
    await tab.waitForTimeout(380);
    const [image, stat] = await tab.evaluate(() => {
      const r = __maze.game.renderer;
      window.groups = {};
      draw05();
      return [r.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1], { ...r.frameInfo, groups }];
    });
    proof.rows[name] = { ...point, ...stat };
    fs.writeFileSync(out + (old ? 'antes-' : '') + name + '.jpg', Buffer.from(image, 'base64'));
    fs.writeFileSync(file, JSON.stringify({ ...proof, errors }, null, 2));
    console.log(name, stat.calls, stat.tris);
  }
  if (!old) {
    const save = await tab.evaluate(async () => {
      const g = __maze.game,
        { snapshot, restoreRun } = await import('./src/save.js');
      const list = () => g.grievers.filter((e) => e.cid?.includes('.wild.')).map((e) => [e.cid, e.spec, e.hp]);
      const before = list(),
        data = JSON.parse(JSON.stringify(snapshot(g, 'lote3')));
      restoreRun(g, data);
      g.wx.spawnCreatures();
      return { flag: data.wx.art053, before, after: list() };
    });
    assert.equal(save.flag, true);
    assert.equal(save.before.length, 3);
    assert.deepEqual(save.before, save.after);
    fs.writeFileSync(out + 'guardado.json', JSON.stringify(save, null, 2));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
