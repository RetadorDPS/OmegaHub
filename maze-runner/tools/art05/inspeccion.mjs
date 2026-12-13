import { chromium } from 'playwright-core';
import fs from 'node:fs';
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage();
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 320));
  });
  await p.goto('http://127.0.0.1:8010/styles.css');
  for (const id of process.argv.slice(2)) {
    const [data, tri] = await p.evaluate(async (id) => {
      const T = await import('./vendor/three.module.js');
      const r = new T.WebGLRenderer({ antialias: true });
      r.setSize(1380, 870);
      const scene = new T.Scene(),
        camera = new T.PerspectiveCamera(29, 1380 / 870, 0.02, 60);
      scene.background = new T.Color(0x536069);
      const key = new T.DirectionalLight(0xffe6c6, 2.4);
      key.position.set(-2, 3, -2);
      const rim = new T.DirectionalLight(0xcfe8ff, 3.8);
      rim.position.set(1, 2, 2);
      scene.add(new T.HemisphereLight(0xfffbef, 0xeccbbb, 1.42), key, rim);
      const animal = await (await import('./src/faunaOrganica.js')).wild05(id);
      scene.add(animal.obj);
      animal.obj.updateMatrixWorld(true);
      animal.update({}, 1, 0.01, 0, 0, 0, new T.Color(0));
      scene.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(animal.obj, true),
        size = box.getSize(new T.Vector3()),
        ctr = box.getCenter(new T.Vector3());
      const d = Math.max(size.y * 2.51, size.z * 1.67);
      camera.position.copy(ctr).add(new T.Vector3(-0.84, id === 'caiman' ? 0.47 : 0.18, -0.56).multiplyScalar(d));
      camera.lookAt(ctr);
      r.render(scene, camera);
      const result = [r.domElement.toDataURL('image/jpeg', 0.95).split(',')[1], r.info.render.triangles];
      animal.dispose();
      r.dispose();
      return result;
    }, id);
    fs.writeFileSync('docs/codex/arte-05/lote2/estudio-' + id + '.jpg', Buffer.from(data, 'base64'));
    console.log(id, tri);
  }
} finally {
  await b.close();
}
