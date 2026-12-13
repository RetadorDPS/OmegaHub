// Inspección interna de escala. No es una partida ni un desbloqueo.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const out = process.env.OUT07 || '/tmp/escala07/';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage();
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text());
  });
  await p.goto('http://127.0.0.1:8010/styles.css');
  for (const [i, name] of ['nhal', 'ossia', 'urd', 'veyra'].entries()) {
    const data = await p.evaluate(async (i) => {
      const T = await import('./vendor/three.module.js');
      const { land } = await import('./art04/mundos.js');
      const { halls } = await import('./art04/registro.js');
      const world = await land(halls[i], 1);
      const scene = new T.Scene(),
        camera = new T.PerspectiveCamera(49, 5 / 3, 0.06, 110);
      const r = (window.studio07 ??= new T.WebGLRenderer({ antialias: true }));
      r.setSize(1280, 768);
      scene.background = new T.Color(0x9bafbf);
      scene.add(world.obj);
      world.illuminate(scene, false);
      const key = new T.DirectionalLight(0xffe6c6, 2.1);
      key.position.set(-6, 9, 4);
      scene.add(key, new T.HemisphereLight(0xc5deff, 0xa27d6c, 1.52));
      Object.assign(world.p, { x: -1.45, z: 2 });
      world.drive(0.04, 0.82, camera, { x: 0, z: 0 }, 0, 0, 1);
      camera.position.set(1.7, 2.2, i === 3 ? 8.2 : 7.25);
      camera.lookAt(0, 2.6, -4);
      camera.fov = 49;
      camera.updateProjectionMatrix();
      await new Promise((resolve) => setTimeout(resolve, 300));
      r.render(scene, camera);
      const img = r.domElement.toDataURL('image/jpeg', 0.94).split(',')[1];
      world.dispose();
      return img;
    }, i);
    fs.writeFileSync(out + name + '.jpg', Buffer.from(data, 'base64'));
    console.log(name);
  }
} finally {
  await browser.close();
}
