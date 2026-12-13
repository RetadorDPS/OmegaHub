import * as T from '../vendor/three.module.js';
export function lighting(scene, renderer, q, day, study = false) {
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = day ? 1.09 : 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = q ? T.PCFSoftShadowMap : T.BasicShadowMap;
  // Cielo analítico en intensidad lineal. La banda solar aporta reflejos al metal sin cargar una panorámica.
  const w = 256,
    h = 128,
    buf = new Uint16Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const y = j / h,
        x = i / w,
        haze = Math.exp(-((y - 0.54) ** 2) * 74),
        sun = Math.exp(-((y - 0.61) ** 2 + (x - 0.29) ** 2) * 630);
      const c = new T.Color(y > 0.5 ? 0x83a7bd : 0x53463b).multiplyScalar(y > 0.5 ? 1 : 0.7);
      c.lerp(new T.Color(0xffefd7), haze);
      c.add(new T.Color(day ? 0xfff8ef : 0xffcb89).multiplyScalar(23 * sun));
      [c.r, c.g, c.b, 1].forEach((a, k) => (buf[(j * w + i) * 4 + k] = T.DataUtils.toHalfFloat(a)));
    }
  const hdr = new T.DataTexture(buf, w, h, T.RGBAFormat, T.HalfFloatType);
  hdr.mapping = T.EquirectangularReflectionMapping;
  hdr.needsUpdate = true;
  const pm = new T.PMREMGenerator(renderer),
    baked = pm.fromEquirectangular(hdr);
  pm.dispose();
  hdr.dispose();
  scene.environment = baked.texture;
  scene.environmentIntensity = day ? 0.86 : 0.64;
  const sky = day ? 0xb7d2dc : 0x88adae;
  scene.background = new T.Color(study ? 0x25343c : sky);
  scene.fog = study ? null : new T.FogExp2(sky, day ? 0.032 : 0.041);
  const key = new T.DirectionalLight(day ? 0xfff0d7 : 0xffd18a, day ? 2.36 : 3.64);
  const fill = new T.HemisphereLight(day ? 0xe2f3ff : 0xaccfe8, 0x775045, day ? 1.14 : 1.08);
  const rim = new T.DirectionalLight(day ? 0xd4eaff : 0x81dffa, study ? 2.67 : 1.02);
  rim.position.set(1, 2, -4);
  key.position.set(-11, study ? 12 : 19, study ? 14 : day ? 6 : -9);
  key.target.position.z = study ? 0 : -3;
  key.castShadow = true;
  key.shadow.mapSize.setScalar([512, 1024, 2048][q]);
  const r = study ? 5 : 15;
  Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: 65 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = study ? 0.003 : 0.027;
  key.shadow.bias = -0.00022;
  scene.add(key, key.target, rim, fill);
  return () => {
    scene.remove(key, key.target, rim, fill);
    key.shadow.dispose();
    baked.dispose();
  };
}
