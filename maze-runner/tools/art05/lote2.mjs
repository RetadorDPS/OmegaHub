import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const out = process.env.OUT06 || 'docs/codex/arte-05/lote2/';
fs.mkdirSync(out,{recursive:true});
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const tab = await browser.newPage({ viewport: { width: 1440, height: 860 }, serviceWorkers: 'block' });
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
  await tab.goto('http://127.0.0.1:' + (process.env.PORT06 || (old ? 8051 : 8010)) + '/index.html?diagnostico05=1');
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
    window.shot = (id) => {
      r._updateCamera = base;
      const pos = (x, y, d, pitch = 0.015) => Object.assign(p, { x, y, dir: d, body: d, pitch, floor: 0 });
      const focus = (a, b, fov = 46) => {
        r._updateCamera = (game) => {
          base(game);
          r.camera.position.set(...a);
          r.camera.lookAt(...b);
          r.camera.fov = fov;
          r.camera.updateProjectionMatrix();
          r.charGroup.visible = false;
        };
      };
      const camp = w.decor.campfire,
        { x, y } = camp;
      let e;
      window.target052 = null;
      if (id === 'area') {
        pos(x - 2, y - 2, 0);
        focus([x - 6, 3.8, y - 6], [x + 2, 1.25, y + 0.8], 56);
      } else if (id === 'paso') pos(x - 3, y - 2, 0.35, 0.09);
      else if (id === 'choza') {
        pos(150, 217, Math.PI / 2);
        focus([154, 2.4, 214], [148, 2.9, 227], 48);
      } else if (id === 'bosque') pos(206, 221, 0.8, 0.07);
      else if (id === 'sector') pos(209, 105, 0, -0.12);
      else if (id === 'nave') pos(277, 69, Math.PI, -0.091);
      else if (id === 'dovela') {
        pos(146, 19.65, Math.PI / 2, 0.12);
        if (r.pk3d) r.pk3d.t = 0;
      } else if (id === 'arco') {
        pos(123, 86, Math.PI / 2);
        focus([123, 1.34, 86], [123, 3.54, 93], 64);
      } else if (['silas', 'brann', 'teo', 'mara'].includes(id)) {
        const v = g.camp.vendor(id);
        pos(v.x + 2, v.y, Math.PI);
        const m = r.vendorModels.get(id).g;
        r._updateCamera = (game) => {
          base(game);
          const u = m.userData.head;
          u.updateWorldMatrix(true, true);
          const T = r.camera.position.constructor;
          r.camera.position.copy(
            u.localToWorld(new T(id === 'brann' ? 0.08 : 0.141, 0.072, id === 'brann' ? 0.54 : 0.728)),
          );
          r.camera.lookAt(u.localToWorld(new T(0, 0.04, 0)));
          r.camera.fov = 36;
          r.camera.updateProjectionMatrix();
          m.visible = true;
          r.charGroup.visible = false;
        };
      } else {
        e = g.grievers.find((x) => x.spec === id && x.floor === 0);
        const dir =
          Array.from({ length: 24 }, (_, j) => ((j + (id === 'caiman' ? 11 : 0)) * Math.PI) / 12).find((a) =>
            [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4].every(
              (d) => !w.circleBlocked(0, e.x + d * Math.cos(a), e.y + d * Math.sin(a), 0.31),
            ),
          ) ?? 0;
        const dx = Math.cos(dir),
          dz = Math.sin(dir),
          c = id === 'caiman';
        pos(e.x + dx * 3.5, e.y + dz * 3.5, dir + Math.PI);
        Object.assign(e, {
          dormant: false,
          parked: false,
          state: 1,
          fx: dx,
          fy: dz,
          sleeping: false,
          posture: 'warn',
        });
        focus([e.x + dx * 3.65, c ? 2.36 : 1.17, e.y + dz * 3.65], [e.x, c ? 0.22 : 0.61, e.y], c ? 40 : 35);
        window.target052 = e;
      }
      window.frame052 = () => {
        if (e && r.gModels.has(e)) r.gModels.get(e).heading = Math.atan2(p.y - e.y, p.x - e.x) + 1.39;
        draw05();
      };
      frame052();
      frame052();
      return { x: p.x, y: p.y, dir: p.dir, region: w.regionAt(0, p.x, p.y), cid: e?.cid };
    };
    draw05();
    return { seed: w.seed, rows: {} };
  });
  await tab.waitForFunction(() => __maze.game.renderer.charGroup?.userData.actor, null, { timeout: 240000 });
  if (!old) {
    await tab.waitForFunction(
      () =>
        ['brann', 'silas', 'teo', 'mara'].every(
          (id) => __maze.game.renderer.vendorModels.get(id).g.userData.lod05,
        ),
      null,
      { timeout: 120000 },
    );
    await tab.evaluate(() => {
      for (const id of ['brann', 'silas', 'teo', 'mara']) {
        const g = __maze.game.renderer.vendorModels.get(id).g,
          m = g.getObjectByName(id + '05');
        for (const [d, show] of [
          [5, true],
          [6, true],
          [9, false],
          [6, false],
          [5, true],
        ]) {
          g.userData.lod05(d);
          if (m.visible !== show) throw Error('LOD ' + id);
        }
      }
    });
  }
  if (process.argv.includes('--saltos')) {
    await (await import('./franquear.mjs')).crosses(tab, out);
    assert.deepEqual(errors, []);
    await browser.close();
    process.exit(0);
  }
  const names = process.argv.slice(2).filter((n) => !n.startsWith('--'));
  for (const name of names.length
    ? names
    : [
        'area',
        'paso',
        'choza',
        'bosque',
        'arco',
        'dovela',
        'sector',
        'nave',
        'mara',
        'silas',
        'teo',
        'brann',
        'lobo',
        'jabali',
        'caiman',
      ]) {
    const point = await tab.evaluate((n) => shot(n), name);
    await tab.waitForTimeout(600);
    if (!old && ['teo', 'brann', 'silas', 'mara'].includes(name))
      await tab.waitForFunction((n) => !!__maze.game.renderer.vendorModels.get(n)?.g.userData.face05, name, {
        timeout: 90000,
      });
    if (!old && point.cid)
      await tab.waitForFunction(() => !!__maze.game.renderer.gModels.get(window.target052)?.wild, null, {
        timeout: 90000,
      });
    const [image, stat] = await tab.evaluate((n) => {
      frame052();
      const r = __maze.game.renderer;
      if (r.vendorModels.has(n)) {
        for (const v of r.vendorModels.values()) v.bubble.visible = false;
        r.renderer.render(r.scene, r.camera);
      }
      return [
        r.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1],
        {
          ...r.frameInfo,
          face: !!r.vendorModels.get(n)?.g.userData.face05,
          body: !!r.gModels.get(window.target052)?.wild,
        },
      ];
    }, name);
    proof.rows[name] = { ...point, ...stat };
    console.log(name, JSON.stringify(proof.rows[name]));
    fs.writeFileSync(out + (old ? 'antes-' : '') + name + '.jpg', Buffer.from(image, 'base64'));
  }
  const dataPath = out + (old ? 'antes' : 'partida') + '.json';
  if (names.length && fs.existsSync(dataPath))
    proof.rows = { ...JSON.parse(fs.readFileSync(dataPath)).rows, ...proof.rows };
  fs.writeFileSync(out + (old ? 'antes' : 'partida') + '.json', JSON.stringify({ ...proof, errors }, null, 2));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
