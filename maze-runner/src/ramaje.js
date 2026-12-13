import * as T from '../vendor/three.module.js';
// Atlas de ramas en perspectiva frontal, compartido por todas las instancias de una copa.
export function branchMap() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  let seed = 5117;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function spray(x, y, a, l, order) {
    const u = x + l * Math.cos(a),
      v = y + l * Math.sin(a);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(u, v);
    g.strokeStyle = '#725643';
    g.lineWidth = 0.85 + order * 0.77;
    g.stroke();
    if (order) {
      spray(u, v, a + (rand() - 0.5) * 0.8, l * 0.74, order - 1);
      for (let s of [-1, 1])
        spray(x + (u - x) * 0.67, y + (v - y) * 0.67, a + s * (0.54 + rand() * 0.63), l * 0.68, order - 1);
    } else
      for (let j = 0; j < 12; j++) {
        const t = j / 12,
          d = a + (j % 2 ? 1 : -1) * (0.36 + rand() * 1.23);
        g.save();
        g.translate(u + (x - u) * t, v + (y - v) * t);
        g.rotate(d);
        const w = 10 + rand() * 15,
          h = 4 + rand() * 6;
        g.fillStyle = 'hsl(' + (65 + rand() * 28) + ' 44% ' + (23 + rand() * 41) + '%)';
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(w * 0.44, -h, w, 0);
        g.quadraticCurveTo(w * 0.43, h, 0, 0);
        g.fill();
        g.restore();
      }
  }
  spray(128, 255, -1.62, 64, 4);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export function foliage() {
  return new T.MeshLambertMaterial({ map: branchMap(), alphaTest: 0.49, side: T.DoubleSide });
}
export function crown(pine = false, n = 26) {
  const xyz = [],
    uv = [],
    ix = [],
    color = [];
  for (let a = 0; a < n; a++) {
    const h = a / n,
      b = a * 2.399,
      r = pine ? 1.26 - h : 0.65 + Math.sin(h * Math.PI) * 0.52;
    const c = Math.cos(b),
      s = Math.sin(b),
      w = 0.57 * r;
    const y = pine ? h * 0.94 : h * 1.38 - 0.69;
    const base = xyz.length / 3;
    for (let t of [0, 0.5, 1])
      for (let sign of [-1, 1]) {
        xyz.push(
          c * t * r + s * sign * w,
          y + (pine ? -0.21 * t : t * 0.43) - t * t * 0.139 + sign * Math.sin(b * 3) * 0.14,
          s * t * r - c * sign * w,
        );
        uv.push((sign + 1) / 2, t);
        const f = 0.59 + t * 0.32 + h * 0.31;
        color.push(f, f, f);
      }
    for (let j of [base, base + 2]) ix.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
  }
  const g = new T.BufferGeometry();
  for (const [name, arr, size] of [
    ['position', xyz, 3],
    ['uv', uv, 2],
    ['color', color, 3],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(arr, size));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
