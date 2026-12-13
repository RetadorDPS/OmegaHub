import { chromium } from 'playwright-core';
import { World } from '../../src/world.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const out = process.env.OUT054 || 'docs/codex/arte-05/lote4/';
fs.mkdirSync(out, { recursive: true });
const single = process.argv.includes('--archivo');
const before = process.argv.includes('--antes'),
  only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const base = before ? 'antes-' : '',
  seed = 4242;
const w = new World(seed, true, 1),
  legacy = new World(seed);
const shots = { area: [187, 199, 0.35, 0.09, 0] };
for (const r of w.courts.slice().sort((a, b) => a.sid - b.sid)) {
  const u = [-6, 6].find((a) => !legacy.circleBlocked(0, r.x + a, r.z + 6, 0.38));
  assert.ok(u);
  const [dx, dz, angle, pitch] = [
    null,
    [0, 6, -Math.PI / 2, 0.27],
    [0.65, 7, -1.04, 0.43],
    [-6, 4, -0.79, 0.32],
    [-6, 6, -0.84, 0.22],
    [5, 6, -2.16, 0.19],
    [6, 5, -2.03, 0.39],
    [0, 7, -1.58, 0.22],
    [6, 4, -2.46, 0.46],
  ][r.sid];
  assert.ok(!legacy.circleBlocked(0, r.x + dx, r.z + dz, 0.26));
  shots[r.kind] = [r.x + dx, r.z + dz, angle, pitch, 0];
}
if (!before)
  for (const r of w.courts) {
    const extra = {
      1: ['bajo', 0, 2, -Math.PI / 2, 0.12, 0],
      2: ['adarve', -3, 0, -0.28, 0.41, 3.24],
      3: ['copas', 4, 7, -2.16, 0.52, 0],
      4: ['nave', 0, 6, -Math.PI / 2, 0.16, 0],
      5: ['lonja', 0, 7, -1.62, 0.08, 0],
      6: ['horno', 0, 4, -1.56, 0.31, 0],
      7: ['veta', -2, 7, -1.36, 0.18, 0],
      8: ['oculo', 0, 5, -1.56, 0.52, 0],
    }[r.sid];
    const [key, x, y, ...p] = extra;
    shots[key] = [r.x + x, r.z + y, ...p];
  }
const crypt = w.courts.find((q) => q.sid === 4);
if (!before) {
  shots.escondite = [crypt.x + 12.27, crypt.z, 0, 0.43, 0];
  shots.rastro = [crypt.x + 5.25, crypt.z, 0, 0.01, 0];
  const a = w.courts.find((q) => q.sid === 1);
  shots.peregrinos = [a.x, a.z + 7.61, -Math.PI / 2, 0.56, 0];
  const b = w.courts.find((q) => q.sid === 2);
  shots.torres = [b.x + 0.68, b.z + 7.6, -1.01, 0.53, 0];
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
    if (/THREE|Error|WebGL:/.test(m.text())) console.log(m.text().slice(0, 200));
  });
  await page.route(/googleapis|gstatic|supabase/, (q) => q.abort());
  await page.goto(
    'http://127.0.0.1:' +
      (before ? 8454 : 8010) +
      (single ? '/MazeRunner.html' : '/index.html') +
      '?diagnostico05=1',
  );
  await page.waitForFunction(() => window.__maze?.diagnostico05);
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
    window.draw54 = () => {
      r._dt = 0.04;
      render(g);
    };
    draw54();
  }, seed);
  await page.waitForFunction(() =>
    ['brann', 'silas', 'mara', 'teo'].every((id) => __maze.game.renderer.vendorModels.get(id).g.userData.face05),
  );
  if (single) {
    const files = await page.evaluate(() => window.__mrSingleFile?.files);
    assert.ok(files > 100);
    console.log('Autónomo', files, 'recursos y cuatro retratos');
  }
  const file = out + base + 'vistas.json',
    rows = only.length && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
  for (const [name, pose] of Object.entries(shots)) {
    if (only.length && !only.includes(name)) continue;
    await page.evaluate(([x, y, dir, pitch, z]) => {
      const g = __maze.game,
        r = g.renderer;
      Object.assign(g.player, { x, y, dir, pitch, z, body: dir, floor: 0, crouch: false, vz: 0 });
      if (g.world.circleBlocked(0, x, y, 0.25) && !z) throw Error('Punto ocupado ' + [x, y]);
      r._camZ = z;
      r._camPos = null;
      r._armDir = null;
      r._camD = undefined;
      draw54();
      for (let i = 0; i < 5; i++) r.pk3d?.update(g, 1, r.camera);
      draw54();
    }, pose);
    await page.waitForTimeout(380);
    const [jpg, stats] = await page.evaluate(() => {
      const g = __maze.game,
        r = g.renderer;
      draw54();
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
  if (!before && process.argv.includes('--andar')) {
    const tests = await page.evaluate(async () => {
      const g = __maze.game,
        p = g.player,
        L = g.world.pk,
        i = g.input;
      const { snapshot, restoreRun } = await import(window.__mrSingleFile ? 'mr:src/save.js' : './src/save.js');
      const data = JSON.parse(JSON.stringify(snapshot(g, 'lote4')));
      restoreRun(g, data);
      const trials = [];
      for (const a of g.world.courts) {
        const course = [a.sid === 2 ? ['cruce', -7.85, 0, 0] : ['cruce', 0, 7.85, -Math.PI / 2]];
        if (a.sid === 4) course.push(['secreto', 6.3, 0, 0], ['regreso', 12.15, 0, Math.PI]);
        if (a.sid <= 2) course.push(a.sid === 1 ? ['puente', -8, -3, 0] : ['puente', -3, -8, Math.PI / 2]);
        for (const [name, x, y, dir] of course) {
          Object.assign(p, {
            x: a.x + x,
            y: a.z + y,
            z: 0,
            floor: 0,
            dir,
            body: dir,
            pitch: 0,
            crouch: false,
            vz: 0,
            moving: false,
            moveAng: null,
            stamina: p.maxStamina,
          });
          Object.assign(p.mv, { st: 'ground', act: null, t: 0, landT: 0, buf: 0, cd: 0 });
          i.keys.clear();
          i.moveX = 0;
          i.moveY = -1;
          let distance = 0,
            top = 0;
          const path = [];
          const hidden = name === 'secreto' || name === 'regreso';
          for (let j = 0; j < 320 && distance < (hidden ? 5.8 : 15.23); j++) {
            i.press.crouch = hidden && j === 0;
            p.update(1 / 30, i, g);
            g.time += 1 / 30;
            distance = (p.x - a.x - x) * Math.cos(dir) + (p.y - a.z - y) * Math.sin(dir);
            top = Math.max(top, p.z);
            if (j % 8 === 0) path.push([p.x, p.y, p.z].map((q) => +q.toFixed(3)));
          }
          i.moveY = 0;
          trials.push({ sid: a.sid, name, distance, top, path });
        }
      }
      const climbs = [];
      for (const a of g.world.courts) {
        for (const f of a.parts.filter((k) => k.climb || k.style === 'caido')) {
          let success = false;
          const states = new Set();
          for (const [dx, dy] of [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
          ]) {
            const x = (f.x0 + f.x1) * 0.5 - dx * ((f.x1 - f.x0) * 0.5 + 0.62),
              y = (f.y0 + f.y1) * 0.5 - dy * ((f.y1 - f.y0) * 0.5 + 0.62);
            if (g.world.circleBlocked(0, x, y, 0.3) || L.blocked(0, x, y, 0.3, { who: 'player', z: 0 })) continue;
            const dir = Math.atan2(dy, dx);
            Object.assign(p, {
              x,
              y,
              z: 0,
              floor: 0,
              dir,
              body: dir,
              pitch: 0,
              crouch: false,
              vz: 0,
              moving: false,
              moveAng: null,
              stamina: p.maxStamina,
            });
            Object.assign(p.mv, { st: 'ground', act: null, t: 0, landT: 0, buf: 0, cd: 0 });
            i.keys.clear();
            i.moveX = 0;
            i.moveY = -1;
            for (let j = 0; j < 95; j++) {
              i.press.jump = j === 0;
              i.press.crouch = false;
              p.update(1 / 30, i, g);
              g.time += 1 / 30;
              states.add(p.mv.st);
              if (
                p.mv.st === 'ground' &&
                (f.climb
                  ? Math.abs(p.z - f.h) < 0.015 && p.x >= f.x0 && p.x <= f.x1 && p.y >= f.y0 && p.y <= f.y1
                  : p.z === 0 &&
                    (p.x - x) * dx + (p.y - y) * dy >
                      0.8 + Math.abs(dx) * (f.x1 - f.x0) + Math.abs(dy) * (f.y1 - f.y0))
              ) {
                success = true;
                break;
              }
            }
            i.moveY = 0;
            if (success) break;
          }
          climbs.push({ room: a.id, style: f.style, h: f.h, success, states: [...states] });
        }
      }
      return { climbs, trials, version: data.wx.courts, restored: g.wx.save().courts };
    });
    fs.writeFileSync(out + 'marcha.json', JSON.stringify(tests, null, 2));
    for (const t of tests.trials) console.log(t.sid, t.name, t.distance, t.top);
    console.log(tests.climbs);
    assert.ok(tests.climbs.length === 4 && tests.climbs.every((c) => c.success));
    assert.equal(tests.version, 1);
    assert.equal(tests.restored, 1);
    assert.ok(
      tests.trials.every(
        (t) =>
          t.distance > (['secreto', 'regreso'].includes(t.name) ? 5.7 : 15) &&
          (t.name !== 'puente' || t.top > 3.2),
      ),
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
