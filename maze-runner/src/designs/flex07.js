// Curva de animación en el espacio del modelo. Las piezas comparten la
// transición y ambos terminales se evalúan también para la cuerda existente.
import { Float32BufferAttribute, Vector3 } from '../../vendor/three.module.js';
export function bend07(model, id, top, bot) {
  const parts = [];
  const [start, reach, rise] = {
    arco_rama: [0.115, 0.071, 0.036],
    arco_tallado: [0.13, 0.089, 0.033],
    arco_tendon: [0.127, 0.075, 0.038],
    arco_brann: [0.18, 0.063, 0.029],
    arco_cruel: [0.375, 0.034, 0.022],
  }[id] || [0.18, 0.058, 0.031];
  function delta(y, point) {
    const u = Math.min(1, Math.max(0, (Math.abs(y) - start) / ((y > 0 ? top.y : -bot.y) - start)));
    const q = id === 'arco_cruel' ? Math.min(1, u * 1.27) : u * u * (1.55 - 0.55 * u);
    point.set(0, -Math.sign(y) * rise * q, reach * q);
  }
  const v = new Vector3();
  for (const mesh of model.children) {
    if (!mesh.isMesh) continue;
    const geo = mesh.geometry,
      p = geo.attributes.position;
    let active = false;
    const offsets = new Float32Array(p.count * 3);
    for (let j = 0; j < p.count; j++) {
      delta(p.getY(j), v);
      if (!v.z) continue;
      active = true;
      offsets[3 * j + 1] = v.y;
      offsets[3 * j + 2] = -v.z;
    }
    if (!active) continue;
    geo.morphTargetsRelative = true;
    geo.morphAttributes.position = [new Float32BufferAttribute(offsets, 3)];
    mesh.updateMorphTargets();
    parts.push(mesh.morphTargetInfluences);
  }
  const a = top.clone(),
    b = bot.clone(),
    da = new Vector3(),
    db = new Vector3();
  delta(a.y, da);
  delta(b.y, db);
  let prev = 0;
  return (draw) => {
    const f = Math.max(0, Math.min(1, draw));
    if (prev === f) return;
    prev = f;
    top.copy(a).addScaledVector(da, f);
    bot.copy(b).addScaledVector(db, f);
    for (const part of parts) part[0] = f;
  };
}
