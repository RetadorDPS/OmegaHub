import { chromium } from 'playwright-core';
import { World } from '../../src/world.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const out = process.env.OUT06 || 'docs/codex/arte-06/caja/';
fs.mkdirSync(out, { recursive: true });
const sequence = process.argv.includes('--secuencia');
const single = process.argv.includes('--archivo');
const before = process.argv.includes('--antes'),
  only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const base = before ? 'antes-' : '',
  seed = 4242;
const w = new World(seed, true, 1);
const { x0, y0 } = w.decor.box;
const shots = {
  plaza: [x0 + 3.9, y0 + 5.25, -2, 0.29, 0, 0.91],
  muelle: [x0 + 1.23, y0 + 2.88, -1.23, 0.33, 0, 0.75],
  ...(!before && {
    carga: [x0 + 0.86, y0 + 2.56, -1.34, 0.23, 0, 0.75],
    retirada: [x0 + 0.86, y0 + 2.56, -1.34, 0.23, 0, 0.75],
  }),
};
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const errors = [];
try {
  const page = await browser.newPage({
    viewport: sequence ? { width: 800, height: 480 } : { width: 1280, height: 768 },
    serviceWorkers: 'block',
  });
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
      (before ? 8607 : 8010) +
      (single ? '/MazeRunner.html' : '/index.html') +
      '?diagnostico05=1',
  );
  console.log('cargado');
  await page.waitForFunction(() => !!window.__maze?.game);
  console.log('listo');
  await page.evaluate(
    async ([seed, sequence]) => {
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
      if (sequence) r.setProfile('bajo', { auto: false, adaptive: false });
      window.draw06 = (dt = 0.04) => {
        r._dt = dt;
        render(g);
      };
      g.camp.update(0.01, g);
      for (let i = 0; i < 80; i++) g.camp.update(0.05, g);
      r._lidOpen = g.camp.delivery ? 0 : 1;
      draw06();
    },
    [seed, sequence],
  );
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
  if (sequence) {
    const pose = [x0 + 0.86, y0 + 2.56, -1.34, 0.23, 0, 0.75];
    if (!before) await page.waitForFunction(() => !!__maze.game.renderer.props.box.hoist?.node);
    await page.evaluate(([x, y, dir, pitch, z, zoom]) => {
      const g = __maze.game,
        r = g.renderer;
      Object.assign(g.player, { x, y, dir, pitch, z, body: dir, floor: 0, crouch: false, vz: 0 });
      r.camDistMul = zoom;
      r._camZ = z;
      r._camPos = null;
      r._armDir = null;
      r._camD = undefined;
      g.camp.supplyT = 9;
      r._lidOpen = 0;
      draw06(0);
    }, pose);
    const series = [];
    for (let i = 0; i < 49; i++) {
      const [jpg, m] = await page.evaluate((i) => {
        const g = __maze.game,
          r = g.renderer,
          gl = r.renderer.getContext(),
          pixel = new Uint8Array(4);
        if (i === 30 && g.camp.delivery) g.interact();
        if (i > 0) for (let k = 0; k < 5; k++) g.camp.update(1 / 30, g);
        const start = performance.now();
        draw06(i === 0 ? 0 : 1 / 6);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        const ms = performance.now() - start;
        return [
          r.renderer.domElement.toDataURL('image/jpeg', 0.92).split(',')[1],
          {
            i,
            ms,
            ...r.frameInfo,
            t: g.camp.supplyT,
            taken: g.camp.delivery?.taken,
            profile: r.profileName,
            width: gl.drawingBufferWidth,
            height: gl.drawingBufferHeight,
            lost: gl.isContextLost(),
          },
        ];
      }, i);
      series.push(m);
      fs.writeFileSync(out + base + i + '.jpg', Buffer.from(jpg, 'base64'));
      fs.writeFileSync(out + base + 'secuencia.json', JSON.stringify(series, null, 2));
      if (i % 6 === 0) console.log(i, m.ms, m.calls, m.tris);
    }
    assert.ok(!series.some((f) => f.lost));
    if (!before) assert.ok(series.at(-1).taken);
  } else {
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
      if (!before && name === 'retirada') {
        await page.evaluate(() => {
          const g = __maze.game;
          const count = () =>
            g.player.inv.filter((s) => s.type === g.camp.delivery.type).reduce((a, s) => a + s.n, 0);
          const initial = count();
          g.interact();
          if (!g.camp.delivery.taken || count() !== initial + 1) throw Error('Fallo al recoger');
          const save = JSON.parse(localStorage.getItem('mazerunner.slot.1'));
          if (!save.camp.delivery.taken || JSON.stringify(g.player.inv) !== JSON.stringify(save.player.inv))
            throw Error('Guardado');
          console.log('recogido');
          for (let i = 0; i < 12; i++) g.camp.update(0.05, g);
        });
      }
      if (!before) await page.waitForFunction(() => !!__maze.game.renderer.props.box.hoist?.node);
      await page.waitForTimeout(380);
      const [jpg, stats] = await page.evaluate(() => {
        const g = __maze.game,
          r = g.renderer;
        const start = performance.now();
        draw06();
        const elapsed = performance.now() - start;
        return [
          r.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1],
          {
            ...r.frameInfo,
            elapsed,
            profile: r.profileName,
            delivery: g.camp.delivery,
            gpu: r.renderer.info.memory,
            camera: r.camera.position.toArray(),
            ...r.courts?.stats,
          },
        ];
      });
      fs.writeFileSync(out + base + name + '.jpg', Buffer.from(jpg, 'base64'));
      rows[name] = { pose, ...stats };
      fs.writeFileSync(file, JSON.stringify(rows, null, 2));
      console.log(name, stats.calls, stats.tris);
    }
    assert.ok(await page.evaluate(() => !document.getElementById('portada06')));
    if (!before) {
      const checks = await page.evaluate(async (single) => {
        const g = __maze.game,
          r = g.renderer,
          t = r.props.box.hoist;
        const module = (name) => import((single ? 'mr:src/' : './src/') + name + '.js');
        const { preparePorters } = await module('torno06');
        const { animateActor } = await module('actor3d');
        const { loadRunData } = await module('save');
        const { ports } = await module('suministros06');
        const kit = await preparePorters();
        const hands = {};
        for (const v of g.camp.vendors) {
          const actor = r.vendorModels.get(v.id).g;
          actor.updateMatrixWorld(true);
          kit.lift(actor,v.id);
          const u = actor.userData;
          const base = (u._t || 0) + 1;
          for (let i = 0; i < 32; i++)
            animateActor(actor, { ...v, pose: 'stand', moving: true }, base + i / 30);
          const diff = (arm, x) =>
            u[arm].bones[2]
              .getWorldPosition(actor.position.clone())
              .distanceTo(u.parcel06.localToWorld(actor.position.clone().set(x, -0.02, 0)));
          hands[v.id] = [diff('armL', 0.232), diff('armR', -0.232)];
        }
        kit.dispose();
        const save = loadRunData();
        const events = { taken: save.camp.delivery?.taken, slot: save.slot, inv: save.player.inv };
        const blocked = g.world.circleBlocked(0, t.dock.x, t.dock.y, 0.34);
        const portsFree = ports(g.camp).every(({ approach: p }) => !g.world.circleBlocked(0, p.x, p.y, 0.34));
        const gone = t.collider;
        for (let i = 0; i < 70; i++) g.camp.update(0.05, g);
        r._updateIntroProps(g);
        const unloaded = !t.ticket && !t.node && !r.camColliders[0].includes(gone) && !g.world.supplyDock;
        return { events, hands, blocked, portsFree, unloaded };
      }, single);
      fs.writeFileSync(out + 'control.json', JSON.stringify(checks, null, 2));
      console.log(checks);
      if (!only.length || only.includes('retirada'))
        assert.ok(checks.events.taken && checks.blocked && checks.portsFree && checks.unloaded);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
