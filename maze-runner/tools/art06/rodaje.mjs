import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const dir = process.env.FOTOGRAMAS || fs.mkdtempSync('/tmp/umbral-'),
  draft = process.argv.includes('--prueba');
console.log(dir);
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  if (!process.env.FOTOGRAMAS) {
    const p = await b.newPage({ serviceWorkers: 'block' });
    await p.goto('http://127.0.0.1:8010/styles.css');
    p.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text());
    });
    await p.evaluate(async () => {
      const T = await import('./vendor/three.module.js'),
        { World } = await import('./src/world.js'),
        { Courts054 } = await import('./src/obra3d.js');
      const w = new World(4242, true, 1),
        r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      r.setSize(1024, 576);
      r.shadowMap.enabled = true;
      r.shadowMap.type = T.PCFSoftShadowMap;
      r.shadowMap.autoUpdate = false;
      const texture = async (name, n) => {
        let m = await new T.TextureLoader().loadAsync('textures/' + name + '.jpg');
        m.wrapS = m.wrapT = T.RepeatWrapping;
        m.repeat.set(n, n);
        m.colorSpace = T.SRGBColorSpace;
        return m;
      };
      const stone = await texture('wall_stone_moss_diff', 1),
        ground = await texture('floor_stone_diff', 10);
      window.stage = (sid) => {
        const room = w.courts.find((q) => q.sid === sid),
          scene = new T.Scene(),
          root = new T.Group();
        new Courts054({ courts: [room] }, root, [], [null, null, null, { map: stone }]).update(
          { x: room.x, y: room.z, floor: 0 },
          null,
        );
        root.position.set(-room.x, 0, -room.z);
        scene.add(root);
        const floor = new T.Mesh(
          new T.PlaneGeometry(42, 42),
          new T.MeshStandardMaterial({ map: ground, color: 0x9b9180 }),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -0.018;
        scene.add(floor);
        const fog = { 1: 0xe6c39b, 3: 0xacc7b5, 8: 0x8d99af }[sid];
        scene.background = new T.Color(fog);
        scene.fog = new T.FogExp2(fog, 0.055);
        // Contrafuertes de fondo para el rodaje sin descarte por sector.
        const rock = new T.MeshStandardMaterial({ map: stone, color: 0x82766c });
        for (let i = 0; i < 32; i++) {
          const a = (i * Math.PI) / 16,
            h = (sid === 3 ? 4 : 8) + 2 * Math.cos(a * 4) + 0.48 * Math.sin(a * 7);
          for (const [w, y, d, z, dy] of [
            [3.4, h, 1, 16, 0],
            [0.85, h + 1, 1.65, 15.2, 0],
            [1.2, 0.36, 2, 15.2, h + 1],
            [3.6, 0.34, 1.5, 16, h],
          ]) {
            const geo = new T.BoxGeometry(w, y, d),
              uv = geo.attributes.uv;
            for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * w * 0.45, uv.getY(j) * y * 0.45);
            const m = new T.Mesh(geo, rock);
            m.rotation.y = a;
            m.position.set(z * Math.sin(a), dy + y / 2, z * Math.cos(a));
            scene.add(m);
          }
        }
        const dust = new T.BufferGeometry(),
          pts = [];
        for (let i = 0; i < 530; i++)
          pts.push(9 * Math.sin(i * 37), 4 + 4 * Math.sin(i * 791), 8 * Math.sin(i * 637.1));
        dust.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
        const motes = new T.Points(
          dust,
          new T.PointsMaterial({
            size: 0.023,
            color: sid === 8 ? 0xb7eaff : 0xffdc87,
            transparent: true,
            opacity: 0.73,
            blending: T.AdditiveBlending,
            depthWrite: false,
          }),
        );
        scene.add(motes);
        scene.add(new T.HemisphereLight(0xfff7ee, 0x897d77, 1.38));
        const sun = new T.DirectionalLight(sid === 8 ? 0xb7d6ff : 0xffd395, 3.8);
        sun.position.set(7, 15, -4);
        scene.add(sun);
        sun.castShadow = true;
        sun.shadow.mapSize.set(1536, 1536);
        Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 45 });
        sun.shadow.normalBias = 0.025;
        scene.traverse((m) => {
          if (m.isMesh) {
            m.frustumCulled = false;
            m.receiveShadow = true;
            m.castShadow = !m.material.transparent;
          }
        });
        r.shadowMap.needsUpdate = true;
        const cam = new T.PerspectiveCamera(61, 16 / 9, 0.06, 70);
        window.frame = (t) => {
          const [x, y, z, tx, ty, tz] =
            sid === 1
              ? [0.25 - 1.6 * t, 1.2 + 0.65 * t, 7.7 - t * 1.6, -2.3, 3, 0]
              : sid === 3
                ? [0.4 + 0.88 * t, 0.96 + 0.32 * t, 7.8 - t * 1.6, -2, 2.9, -1]
                : [0.4 + 1.15 * t, 2.1 - 0.6 * t, 7.8 - 1.05 * t, -2, 4.7, -0.8];
          motes.position.set(t * 0.45, t * 0.37, 0);
          cam.position.set(x, y, z);
          cam.lookAt(tx, ty, tz);
          r.render(scene, cam);
          return r.domElement.toDataURL('image/jpeg', 0.95).split(',')[1];
        };
      };
    });
    let k = 0;
    for (const sid of [1, 3, 8]) {
      await p.evaluate((s) => stage(s), sid);
      const n = draft ? 2 : 36;
      for (let i = 0; i < n; i++) {
        const jpg = await p.evaluate((t) => frame(t), i / (n - 1));
        fs.writeFileSync(dir + '/' + String(k++).padStart(3, '0') + '.jpg', Buffer.from(jpg, 'base64'));
      }
      console.log(sid, k);
    }
  }
  if (!draft) {
    fs.mkdirSync('video', { recursive: true });
    fs.copyFileSync(dir + '/000.jpg', 'textures/umbral06.jpg');
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-framerate',
      '12',
      '-i',
      dir + '/%03d.jpg',
      '-filter_complex',
      '[0:v]split=3[a][b][c];' +
        ['a', 'b', 'c']
          .map(
            (l, i) =>
              '[' +
              l +
              ']trim=start_frame=' +
              i * 36 +
              ':end_frame=' +
              (i + 1) * 36 +
              ',setpts=PTS-STARTPTS,fade=in:0:4,fade=out:31:4[' +
              l +
              'f];',
          )
          .join('') +
        '[af][bf][cf]concat=n=3:v=1:a=0,fps=12',
      '-c:v',
      'libx264',
      '-threads',
      '3',
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-an',
      'video/umbral06.mp4',
    ]);
  }
} finally {
  await b.close();
}
