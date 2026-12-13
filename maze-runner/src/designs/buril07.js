// Un envío por encaje rígido. Las lamas y los adornos se mueven con su propia
// articulación. Nunca se funden el casco con el cuello ni el brazo con el torso.
import * as T from '../../vendor/three.module.js';
let metal;
function surface() {
  if (metal) return metal;
  metal = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.63,
    roughness: 0.5,
    side: T.DoubleSide,
  });
  if (typeof document !== 'undefined') {
    const map = new T.TextureLoader().load('textures/buril07.webp', undefined, undefined, () => {
      metal.map = null;
      metal.needsUpdate = true;
    });
    map.wrapS = map.wrapT = T.RepeatWrapping;
    metal.map = map;
  }
  metal.userData.buril07 = true;
  globalThis.__mrMetal?.(metal);
  metal.customProgramCacheKey = () => 'buril07-1';
  metal.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute vec3 orm07; varying vec3 finish07;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfinish07=orm07;');
    s.fragmentShader =
      'varying vec3 finish07;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
   float etch07=.5;
   #ifdef USE_MAP
    vec3 sheet07=texture2D(map,vMapUv).rgb;
    etch07=mix(sheet07.r,sheet07.g,step(.25,finish07.z));
    etch07=mix(etch07,sheet07.b,step(.75,finish07.z));
   #endif
   etch07=mix(etch07,.57,step(.9,finish07.z));
   diffuseColor.rgb*=.39+1.06*etch07;
   totalEmissiveRadiance+=.28*step(.97,finish07.z)*diffuseColor.rgb;
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=clamp(finish07.x+roughness-.5+.35*(.51-etch07),.19,.97);',
        )
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=finish07.y*metalness/.63;');
  };
  return metal;
}
const swatches = {
  steel: 0x66707b,
  engraved: 0x987749,
  brass: 0xe5ac54,
  rivet: 0xe3b56c,
  chitin: 0x294340,
  cruel: 0x878583,
  cruelGrey: 0x413b3b,
  cruelBlue: 0x459997,
};
export const kit07 = {
  batch07(id, parts, palette, mir) {
    const count = parts.reduce((s, b) => s + b.pos.length / 3, 0);
    const p = new Float32Array(count * 3),
      n = new Float32Array(count * 3),
      c = new Uint8Array(count * 3),
      uv = new Float32Array(count * 2),
      orm = new Uint8Array(count * 3),
      ix = [];
    let base = 0;
    const swatch = new T.Color();
    for (const b of parts) {
      const f = palette[b.mk];
      swatch.set(swatches[b.mk] ?? f.c);
      const pigment = swatch.clone();
      const steel = f.m >= 0.4,
        inscription = /engraved|brass|rivet/.test(b.mk);
      for (let j = 0; j < b.pos.length / 3; j++) {
        const i = base + j,
          q = 3 * i,
          o = 3 * j;
        p[q] = mir * b.pos[o];
        p[q + 1] = b.pos[o + 1];
        p[q + 2] = b.pos[o + 2];
        if (id === 'casco_brann') {
          const crest = T.MathUtils.smoothstep(p[q + 1], 0.165, 0.251);
          p[q + 1] += 0.044 * crest;
          p[q + 2] *= 1 + 0.088 * crest;
        }
        n[q] = mir * b.nor[o];
        n[q + 1] = b.nor[o + 1];
        n[q + 2] = b.nor[o + 2];
        if (b.ink) swatch.fromBufferAttribute(b.ink, j).multiply(pigment);
        const dirt = 0.76 + 0.18 * Math.max(0, n[q + 1]) + 0.05 * Math.sin(p[q + 2] * 77 + p[q + 1] * 63);
        c[q] = 255 * dirt * swatch.r;
        c[q + 1] = 255 * dirt * swatch.g;
        c[q + 2] = 255 * dirt * swatch.b;
        orm[q] = 255 * f.r;
        orm[q + 1] = 255 * f.m;
        orm[q + 2] = f.e ? 255 : b.mk === 'visor' ? 235 : inscription ? 204 : steel ? 0 : 128;
        uv[2 * i] = b.uv[2 * j];
        uv[2 * i + 1] = b.uv[2 * j + 1];
      }
      for (let j = 0; j < b.idx.length; j += 3)
        ix.push(base + b.idx[j], base + b.idx[j + (mir < 0 ? 2 : 1)], base + b.idx[j + (mir < 0 ? 1 : 2)]);
      base += b.pos.length / 3;
    }
    const g = new T.BufferGeometry();
    for (const [key, array] of Object.entries({ position: p, normal: n, uv, color: c, orm07: orm }))
      g.setAttribute(key, new T.BufferAttribute(array, key === 'uv' ? 2 : 3, array instanceof Uint8Array));
    g.setIndex(ix);
    if (id === 'casco_brann') g.computeVertexNormals();
    const group = new T.Group();
    group.name = id;
    group.userData.pieceId = id;
    const mesh = new T.Mesh(g, surface());
    mesh.name = id + ':buril';
    group.add(mesh);
    return group;
  },
};

// Únicamente para plantillas de utilería rígida, antes de clonar o aplicar desgaste.
// Conserva el mapa de madera, las piezas transparentes y la emisión animada.
export function inlay07(root) {
  const all = [],
    inks = new Set();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o.isMesh) {
      all.push(o);
      inks.add(o.material);
    }
  });
  if (inks.size <= 3) return;
  const inverse = root.matrixWorld.clone().invert(),
    matrix = new T.Matrix4(),
    parts = [],
    palette = [],
    remove = [];
  for (const o of all) {
    const m = o.material;
    if (
      !m.isMeshStandardMaterial ||
      m.transparent ||
      (!m.userData.leather07 && (m.map || m.userData.patinaPending)) ||
      m.emissive.getHex() !== 0 ||
      o.children.length ||
      o.isSkinnedMesh ||
      o.morphTargetInfluences
    )
      continue;
    matrix.multiplyMatrices(inverse, o.matrixWorld);
    const g = o.geometry.clone().applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    const { position, normal, uv, color } = g.attributes;
    const idx = g.index ? Array.from(g.index.array) : Array.from({ length: position.count }, (_, i) => i);
    if (matrix.determinant() < 0)
      for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    const mk = palette.length;
    palette.push({ c: m.color, m: m.metalness, r: m.roughness });
    parts.push({
      pos: position.array,
      nor: normal.array,
      uv: uv?.array || new Float32Array(2 * position.count),
      ink: color,
      idx,
      mk,
    });
    remove.push(o);
    g.dispose();
  }
  if (parts.length < 2) return;
  const pack = kit07.batch07(root.name || 'reliquia', parts, palette, 1);
  for (const mesh of remove) mesh.removeFromParent();
  root.add(pack.children[0]);
}
