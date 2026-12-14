import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const old = process.argv.includes('--antes'),
  single = process.argv.includes('--archivo');
const out = process.env.OUT07 || 'docs/codex/arte-07/';
fs.mkdirSync(out, { recursive: true });
const poses = Object.fromEntries(
  Object.entries(JSON.parse(fs.readFileSync('docs/codex/arte-05/lote4/vistas.json')))
    .slice(0, 9)
    .map(([k, v]) => [k, v.pose]),
);
const names = process.argv.slice(2).filter((s) => !s.startsWith('--'));
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const prefix = out + (old ? 'antes-' : '');
try {
  const page = await b.newPage({
    viewport: { width: 1280, height: 768 },
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.setDefaultTimeout(280000);
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  page.on('console', (m) => {
    if (/Error|07:|THREE|reserva/.test(m.text())) console.log(m.text().slice(0, 200));
  });
  await page.route(/googleapis|gstatic|supabase/, (q) => q.abort());
  await page.goto(
    'http://127.0.0.1:' +
      (old ? 8706 : 8010) +
      (single ? '/MazeRunner.html' : '/index.html') +
      '?diagnostico05=1',
  );
  await page.waitForFunction(() => window.__maze?.game?.renderer);
  await page.evaluate(async () => {
    const g = __maze.game,
      r = g.renderer;
    await g.startRun({
      name: 'Dintel',
      seedMode: 'manual',
      seed: 4242,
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
    window.draw07 = r.render.bind(r);
    r.render = () => {};
    window.pose07 = (pose) => {
      const [x, y, dir, pitch, z] = pose;
      Object.assign(g.player, { x, y, dir, pitch, z, body: dir, floor: 0, crouch: false, vz: 0 });
      if (g.world.circleBlocked(0, x, y, 0.24) && !z) throw Error('ocupado ' + pose);
      r._camZ = z;
      r._camPos = null;
      r._armDir = null;
      r._camD = undefined;
      const submit = r.renderer.render;
      r.renderer.render = () => {};
      for (let j = 0; j < 9; j++) {
        r._dt = 0.04;
        draw07(g);
        r.pk3d?.update(g, 1, r.camera);
      }
      r.renderer.render = submit;
    };
    pose07([187, 199, 0.35, 0.09, 0]);
  }, null);
  await page.waitForFunction(
    () =>
      __maze.game.renderer.charGroup.userData.actor &&
      ['brann', 'silas', 'mara', 'teo'].every(
        (id) => __maze.game.renderer.vendorModels.get(id).g.userData.face05,
      ),
  );
  if (!old) await page.waitForFunction(() => __maze.game.renderer.charGroup.userData.art07);
  console.log('Actores listos');
  const result = {};
  for (const name of names.length ? names : [...Object.keys(poses), 'rostro', 'espalda']) {
    const pose = poses[name] || poses.area;
    if (name.startsWith('equipo'))
      await page.evaluate(async (name) => {
        const inv = await import(window.__mrSingleFile ? 'mr:src/inventory.js' : './src/inventory.js');
        const game = __maze.game,
          p = game.player;
        const armor = name === 'equipo-cerrado' ? ['casco_cruel', 'peto_cruel'] : ['casco_brann', 'alpha'];
        for (const id of [
          ...armor,
          'guantes_brann',
          'pantalon_brann',
          'botas_brann',
          'espada_peregrino',
          'escudo_cometa',
        ]) {
          if (p.gear.on[inv.slotOf(id)]?.def === id) continue;
          if (!inv.equipNew(game, inv.makeInstance(p, id, { rar: 'comun', aff: [] }))) throw Error(id);
        }
        p.weapon = 'machete';
      }, name);
    await page.evaluate((p) => pose07(p), pose);
    await page.waitForTimeout(430);
    const [stats, data] = await page.evaluate(
      ({ name, pose }) => {
        const g = __maze.game,
          r = g.renderer,
          cam = r.camera,
          R = r.renderer,
          u = r.charGroup.userData;
        const save = r._updateCamera;
        if (name === 'rostro' || name === 'espalda' || name.startsWith('equipo-')) {
          r._updateCamera = function (...args) {
            save.apply(this, args);
            u.head.updateWorldMatrix(true, true);
            const V = cam.position.constructor;
            cam.position.copy(
              u.head.localToWorld(
                name.startsWith('equipo-')
                  ? new V(0.77, 0.03, name === 'equipo-dorso' ? -2.37 : 2.37)
                  : new V(0.22, 0.098, name === 'rostro' ? 0.918 : -1.73),
              ),
            );
            cam.lookAt(
              u.head.localToWorld(
                new V(0, name === 'rostro' ? -0.054 : name.startsWith('equipo-') ? -0.505 : -0.309, 0),
              ),
            );
            cam.fov = name === 'rostro' ? 31 : 39;
            cam.updateProjectionMatrix();
          };
        }
        r._dt = 0.04;
        draw07(g);
        r._updateCamera = save;
        const stats = {
          pose,
          camera: cam.position.toArray(),
          ...r.frameInfo,
          ...r.courts?.stats,
          profile: r.profileName,
          resolution: [R.domElement.width, R.domElement.height],
        };
        let t = 0,
          c = 0;
        const parts = [];
        r.charGroup.traverseVisible((o) => {
          if (o.isMesh) {
            let n = (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
            t += n;
            c++;
            parts.push([o.name, n]);
          }
        });
        stats.hero = { t, c };
        if (name === 'area' || name === 'equipo') stats.parts = parts;
        return [stats, R.domElement.toDataURL('image/jpeg', 0.94).split(',')[1]];
      },
      { name, pose },
    );
    result[name] = stats;
    console.log(name, stats.calls, stats.tris, stats.hero);
    fs.writeFileSync(prefix + name + '.jpg', Buffer.from(data, 'base64'));
    fs.writeFileSync(prefix + 'campo.json', JSON.stringify(result, null, 2));
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
