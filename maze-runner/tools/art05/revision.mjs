import { chromium } from 'playwright-core';
import fs from 'node:fs';
const root = 'docs/codex/arte-05/revision/';
fs.mkdirSync(root, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', console.error);
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 200));
  });
  await page.goto('http://127.0.0.1:8054/styles.css');
  const cats = await page.evaluate(async () => {
    const { registry, arsenal } = await import('./art04/registro.js');
    const { actor, outfit, normalize } = await import('./art04/vestir.js');
    const { creature } = await import('./art04/fauna.js');
    const { forge } = await import('./art04/forja.js');
    const { loot } = await import('./art04/botin.js');
    const { land } = await import('./art04/mundos.js');
    const { dispose } = await import('./art04/taller.js');
    const T = await import('./vendor/three.module.js');
    const renderer = new T.WebGLRenderer({ antialias: true }),
      camera = new T.PerspectiveCamera(36, 1, 0.01, 150);
    const side = 224;
    renderer.setSize(side, side);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    const sheet = document.createElement('canvas'),
      ctx = sheet.getContext('2d');
    const categories = Array.from(new Set(Array.from(registry.values(), (d) => d.category)));
    window.review = async (cat) => {
      let list = [...registry.values()].filter((d) => d.category === cat);
      const cols = Math.min(5, list.length);
      sheet.width = side * cols;
      sheet.height = 252 * Math.ceil(list.length / cols);
      ctx.fillStyle = '#18252e';
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      for (const d of list) {
        const scene = new T.Scene(),
          l = new T.DirectionalLight(0xffefd9, 3.8),
          fill = new T.DirectionalLight(0xbdeaff, 2.1);
        l.position.set(1, 2, 2);
        fill.position.set(-1, 1, -1);
        scene.add(l, fill, new T.HemisphereLight(0xffffff, 0x897878, 1.66));
        scene.background = new T.Color(0x374553);
        const a = outfit(cat === 'traje' ? d.i : 13);
        if (cat === 'persona') a.head = 30;
        if (cat === 'casco') a.head = d.i;
        const w = ['bioma', 'refugio', 'camara'].includes(cat),
          face = cat === 'casco' || cat === 'persona';
        const m = w
          ? await land(d, 0)
          : arsenal.includes(d)
            ? { obj: forge(d, 0) }
            : cat === 'hallazgo'
              ? { obj: loot(d.i, 0) }
              : d.anchor === 'suelo'
                ? creature(d, 0)
                : await actor(0, a, cat === 'persona' ? d : undefined);
        scene.add(m.obj);
        for (let i = 0; i < 5; i++) m.tick?.(i * 0.05, 0);
        camera.fov = 36;
        if (w) {
          m.illuminate(scene, 0);
          m.drive(0.016, 0.01, camera, { x: 0, z: 0 }, 0, 0.12, 1);
        } else {
          const box = new T.Box3().setFromObject(m.obj, true),
            at = face
              ? m.head.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 0.05, 0))
              : box.getCenter(new T.Vector3());
          const e = box.getSize(new T.Vector3()),
            dist = face ? 0.82 : Math.max(...e.toArray()) * 1.95;
          camera.position
            .set(d.anchor === 'suelo' ? 0.93 : 0.37, 0.21, 1)
            .setLength(dist)
            .add(at);
          camera.lookAt(at);
        }
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        const x = (d.i % cols) * side,
          y = 252 * Math.floor(d.i / cols);
        ctx.drawImage(renderer.domElement, x, y);
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px sans-serif';
        ctx.fillText(d.i + 1 + ' ' + d.name, x + 6, y + 243, 210);
        m.dispose?.();
        dispose(scene);
      }
      return sheet.toDataURL('image/jpeg', 0.91).split(',')[1];
    };
    return categories;
  });
  for (const cat of cats) {
    const data = await page.evaluate((c) => window.review(c), cat);
    fs.writeFileSync(root + cat + '.jpg', Buffer.from(data, 'base64'));
    console.log(cat);
  }
} finally {
  await browser.close();
}
