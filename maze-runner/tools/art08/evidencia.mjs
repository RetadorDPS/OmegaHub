import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir = 'docs/codex/arte-08/',
  mode = process.argv[2];
const film = mode === 'video';
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage({
    viewport: film ? { width: 848, height: 540 } : { width: 1280, height: 853 },
    serviceWorkers: 'block',
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  p.on('response', (r) => {
    if (r.status() > 399) errors.push(r.url());
  });
  await p.goto('http://127.0.0.1:8108/umbria.html?qa08=1');
  await p.waitForFunction(() => window.lab?.v.obj.userData.art07);
  await p.evaluate(async () => Promise.all(lab.g.enemies.map(lab.load)).then(() => null));
  const shot = async (name) => {
    await p.screenshot({ path: dir + name + '.jpg', quality: 94 });
    console.log(name);
  };
  if (film) {
    const folder = fs.mkdtempSync('/tmp/umbria-film-');
    console.log(folder);
    await p.evaluate(async () => {
      await lab.at(0, 0, 0);
      lab.equipClass(lab.p, 'Guerrero');
    });
    await p.keyboard.down('w');
    for (let j = 0; j < 90; j++) {
      if (j === 29) {
        await p.keyboard.up('w');
        await p.keyboard.down('f');
      }
      if (j === 34) await p.keyboard.press('r');
      if (j === 49) {
        await p.keyboard.up('f');
        await p.keyboard.down('w');
      }
      if (j === 60) await p.keyboard.up('w');
      if (j === 78) await p.keyboard.down('w');
      await p.evaluate((j) => {
        if (j >= 60 && j < 78) lab.g.input.yaw = ((j - 59) * Math.PI) / 36;
        lab.advance(0.1);
      }, j);
      await p.screenshot({ path: folder + '/' + String(j).padStart(3, '0') + '.jpg', quality: 91 });
    }
    assert(await p.evaluate(() => lab.g.enemies[0].hp === 0));
    console.log(folder);
  } else {
    const views = [
      ['umbral', 0, 0, 0.08, 1, null, Math.PI],
      ['refugio', -0.42, 8.66, -0.56, 0.86, null, -1.47],
      ['guerrero', 0, -2, 0.21, 0.69, 'Guerrero', 0.83],
      ['arquero', 0, -1.1, 0.29, 0.675, 'Arquero', 1.64, 0.32],
      ['mago', 0, -1.1, -0.28, 0.678, 'Mago', 0.38],
      ['lanza', 0.34, -1.26, 0.04, 0.68, 'Guerrero', 1.02],
      ['lobo', 0, -13.8, 0.12, 0.76, 'Guerrero', 2.92, 0.34],
      ['salto', -6.93, -15.58, 1.53, 0.81, 'Guerrero', -Math.PI / 2],
      ['oratorio', -25.83, -15.35, -0.056, 0.81, 'Mago', 3.08],
      ['cripta', -15, -25.9, 0.05, 0.97, 'Mago', 3.02],
      ['aljibe', 15, -11.57, 0.026, 1.04, 'Arquero', Math.PI],
      ['nhal', 15, -26.44, -0.06, 1.07, 'Arquero', Math.PI],
      ['urd', 0, -38.57, 0.14, 1.21, 'Guerrero', Math.PI],
      ['duelo', 0, -41.44, -0.38, 1.21, 'Guerrero', Math.PI],
      ['alba', 0, -45.77, -0.32, 0.706, null, -0.82],
    ];

    for (const [id, x, z, a, zoom, role, angle, t] of views) {
      if (mode && id !== mode) continue;
      await p.evaluate(
        async ({ id, x, z, a, zoom, role, angle, t }) => {
          const { p, at, advance, g, equipClass, weapon } = lab;
          if (role) equipClass(p, role);
          if (['urd', 'duelo', 'alba'].includes(id)) {
            p.key = p.gate = true;
            p.unlock = -1;
          }
          if (id === 'oratorio') p.secret = true;
          if (id === 'lanza') {
            weapon(p, 'lanza_hoja');
            p.shieldId = null;
          }
          await at(x, z, a, zoom);
          p.angle = angle;
          g.input.x = g.input.z = 0;
          advance(0.12);
          if (t) {
            g.action('attack');
            advance(t);
          }
          if (id === 'salto') {
            g.input.x = -1;
            advance(0.05);
            g.action('use');
            advance(0.24);
            g.input.x = 0;
          }
          if (id === 'duelo') advance(0.63);
          if (id === 'alba') {
            equipClass(p, 'Guerrero');
            await at(0, -41.9, 0);
            g.input.attack = true;
            for (let i = 0; i < 640 && !p.won; i++) {
              g.step(1 / 60);
              if (p.health < 60) g.action('drink');
            }
            if (!p.won) throw Error('Urd');
            g.input.attack = false;
            advance(1);
            await at(x, z, a, zoom);
            p.angle = angle;
            advance(0.18);
          }
        },
        { id, x, z, a, zoom, role, angle, t },
      );
      await shot(id);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
