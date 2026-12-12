// Desde maze-runner/ con servidor en 8010 y playwright-core del proyecto raíz.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
const root = 'http://127.0.0.1:8010/';
const folder = process.env.CAPTURAS;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
});
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 960, height: 480 },
    hasTouch: true,
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(95000);
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  const ev = (fn) => page.evaluate(fn);
  const tap = (label) => page.locator('#san button').filter({ hasText: label }).first().tap();
  async function shot(name) {
    if (!folder) return;
    await mkdir(folder, { recursive: true });
    await page.screenshot({ path: folder + '/' + name + '.jpg', quality: 88 });
  }
  await page.goto(root + 'manifest.webmanifest');
  await ev(() => localStorage.setItem('test.san', 'intacta'));
  const cls = process.argv[2] || 'guerrero',
    profile = process.argv[3] || 'alto';
  await page.goto(root + '?santuario=1&perfil=' + profile);
  await page.locator('#san [data-c=' + cls + ']').tap();
  await page.waitForFunction(() => window.__maze?.game?.sanPoint);
  assert.deepEqual(
    await ev(() => {
      const g = __maze.game,
        q = g.sanPoint;
      return [g.world.regionAt(0, q.x, q.y), g.player.cls.id, g.saveNow(), localStorage.getItem('test.san')];
    }),
    [1, cls, false, null],
  );
  await page.waitForTimeout(1700);
  await shot('01-umbral');
  await tap('Entrar');
  await page.waitForFunction(() => __maze.game.sanRoom);
  await ev(() => {
    const s = __maze.game.sanRoom;
    window.step = s.frame.bind(s);
    s.frame = () => {};
    step(0.02);
  });
  await shot('02-despertar');
  await tap('Omitir');
  await ev(() => step(0.02));
  await shot('03-' + profile);
  console.log(
    'perfil y dibujo',
    await ev(() => [__maze.game.renderer.profileName, __maze.game.renderer.renderer.info.render]),
  );
  await tap('Reliquias');
  await tap('Ver hoja');
  await ev(() => step(0));
  await shot('04-aguja');
  await tap('Volver');
  await tap('Equipar');
  await ev(() => step(0.02));
  await shot('05-manto');
  await page.locator('#btnDodge').tap();
  assert.ok(
    await ev(() => {
      step(0.02);
      return Boolean(__maze.game.player.dodge);
    }),
  );
  await tap('Reiniciar');
  await ev(() => {
    const s = __maze.game.sanRoom;
    s.equip(false);
    step(0.02);
  });
  const result = await ev(() => {
    const g = __maze.game,
      s = g.sanRoom,
      p = g.player;
    const hist = [];
    for (let i = 0; i < 1800 && !s.ended; i++) {
      p.dir = p.body = Math.atan2(s.b.y - p.y, s.b.x - p.x);
      if (p.cls.id === 'mago') {
        if (i % 15 === 0) g.input.press['skill' + (i % 30 ? 1 : 0)] = true;
      } else if (p.cls.id === 'arquero') {
        g.input.attackHeld = i % 60 < 50;
        if (i % 60 === 0) g.input.press.attack = true;
      } else if (i % 27 === 0) g.input.press.attack = true;
      s.tick(0.02);
      if (!hist.includes(s.phase)) hist.push(s.phase);
    }
    return [hist, s.b.hp, p.health, s.inventory.size];
  });
  console.log('combate', cls, result);
  assert.equal(result[1], 0);
  assert.equal(result[3], 2);
  await ev(() => step(0));
  await shot('08-victoria');
  await tap('Explorar');
  await ev(() => {
    const s = __maze.game.sanRoom;
    s.g.player.dir = -1.57;
    s.g.player.pitch = 0.45;
    step(0);
  });
  await shot('09-boveda');
  await tap('Reiniciar');
  assert.ok(
    await ev(() => {
      const s = __maze.game.sanRoom,
        p = s.g.player;
      p.x = s.c.x + 15;
      step(0.02);
      return (
        s.b.hp === s.b.maxHp &&
        p.health === p.maxHealth &&
        Math.hypot(s.cam.position.x, s.cam.position.z) <= 13.16 &&
        p.x - s.c.x <= 11.851
      );
    }),
  );
  if (process.env.VIDEO) {
    await mkdir(process.env.VIDEO, { recursive: true });
    await ev(() => {
      let s = __maze.game.sanRoom;
      s.reset();
      s.equip(true);
      s.g.player.y = s.b.y + 3;
    });
    const seen = new Set();
    for (let f = 0; f < 145; f++) {
      const [data, phase, won] = await page.evaluate((f) => {
        const g = __maze.game,
          p = g.player,
          s = g.sanRoom;
        for (let i = 0; i < 5; i++) {
          if ((f * 5 + i) % 27 === 0) g.input.press.attack = true;
          if (i === 4) step(0.02);
          else s.tick(0.02);
        }
        return [g.canvas.toDataURL('image/jpeg', 0.89).split(',')[1], s.phase, s.ended];
      }, f);
      await writeFile(process.env.VIDEO + '/' + String(f).padStart(3, '0') + '.jpg', Buffer.from(data, 'base64'));
      if (!seen.has(phase)) {
        seen.add(phase);
        await shot('fase-' + phase);
      }
      if ([8, 20, 34, 46, 54, 64].includes(f)) await shot('golpe-' + f);
      if (won) break;
    }
    assert.equal(seen.size, 3);
  }
  await page.goto(root + 'manifest.webmanifest');
  assert.equal(await ev(() => localStorage.getItem('test.san')), 'intacta');
  assert.deepEqual(errors, []);
  console.log('OK');
} finally {
  await browser.close();
}
