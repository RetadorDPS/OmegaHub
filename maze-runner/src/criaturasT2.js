/* =============================================================
   M13-B.6 · Criaturas de Tripo 02 que no son bípedas ni cuadrúpedas
   (aves, libélula, serpiente) y piezas estáticas (estatua del arquero,
   piezas del «conjunto»).

   Las copias de juego salen de tools/m13b/estaticos.mjs: orientadas a
   +Z (hocico/pico delante), en metros, apoyadas en y = 0. Aquí, al
   cargarlas, se mide la malla y se le crea un ESQUELETO PROPIO con pesos
   por vértice (como faunaOrganica hace con los cuadrúpedos):

   · ave       cuerpo, cuello, cabeza, ala izquierda/derecha, pata
               izquierda/derecha y cola (8 huesos)
   · insecto   cuerpo, cabeza, cuatro alas y dos tramos de cola (8)
   · serpiente cadena de 7 huesos desde el anillo del suelo hasta la
               cabeza (el anillo apoyado no se mueve)

   La animación es procedural y por nombre (ANIMS[tipo]): el banco de
   pruebas (laboratorio) la elige con un botón; el equipo de IA y mundo
   puede llamar a update() con el mismo nombre y la velocidad real.
   Nada de esto se precarga ni entra en la partida todavía: es una
   pieza preparada («listo»), apagada hasta que se decida su sitio.
   ============================================================= */
import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';

const DIR = 'models/tripo02/juego/';
const smooth = T.MathUtils.smoothstep;

/** Pieza → tipo y medidas propias (fracciones del alto H o metros). */
export const CRIATURAS_T2 = {
  'ave-azul': { tipo: 'ave', cadera: 0.3, cuello: 0.6, alaX: 0.19, alaAbierta: true, nombre: 'Ave azul' },
  ciguena: { tipo: 'ave', cadera: 0.4, cuello: 0.64, alaX: 0.1, alaAbierta: false, nombre: 'Cigüeña' },
  libelula: { tipo: 'insecto', cuerpoX: 0.1, vuelo: 0.9, nombre: 'Libélula' },
  abismo: { tipo: 'serpiente', anillo: 0.28, nombre: 'Abismo' },
  arquero: { tipo: 'estatua', nombre: 'Arquero (estatua)' },
  'conjunto-armadura': { tipo: 'estatua', nombre: 'Armadura del conjunto' },
  'conjunto-espada': { tipo: 'estatua', nombre: 'Espada del conjunto' },
  'conjunto-escudo': { tipo: 'estatua', nombre: 'Escudo del conjunto' },
  'conjunto-capa': { tipo: 'estatua', nombre: 'Capa del conjunto' },
};
/** Animaciones por tipo: [nombre, velocidad del suelo en m/s]. */
export const ANIMS = {
  ave: [['Reposo', 0], ['Andar', 0.7], ['Picotear', 0], ['Aletear', 0], ['Volar', 3.5], ['Atacar', 0], ['Recibir golpe', 0], ['Muerte', 0]],
  insecto: [['Posada', 0], ['Volar quieta', 0], ['Volar', 3], ['Lanzarse', 0], ['Recibir golpe', 0], ['Muerte', 0]],
  serpiente: [['Reposo', 0], ['Ondular', 0], ['Acechar', 0], ['Atacar', 0], ['Sisear', 0], ['Recibir golpe', 0], ['Muerte', 0]],
  estatua: [['Quieta', 0], ['Girar', 0]],
};

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

function medir(geo) {
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  return { mn: b.min.clone(), mx: b.max.clone(), H: b.max.y - b.min.y, W: b.max.x - b.min.x, L: b.max.z - b.min.z };
}
/** Pesos (4 por vértice) a partir de puntuaciones por hueso. */
function pesos(geo, nb, puntua) {
  const p = geo.attributes.position, n = p.count, J = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  const s = new Float32Array(nb), v = new T.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i); s.fill(0); puntua(v, s);
    const idx = [...s.keys()].sort((a, b) => s[b] - s[a]).slice(0, 4);
    let tot = 0; for (const k of idx) tot += s[k];
    if (tot <= 1e-6) { J[i * 4] = 0; W[i * 4] = 1; continue; }
    idx.forEach((k, q) => { J[i * 4 + q] = k; W[i * 4 + q] = s[k] / tot; });
  }
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(J, 4));
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(W, 4));
}
/** Centro (x, z) del corte horizontal a la altura y (serpiente). */
function centroCorte(geo, y, h) {
  const p = geo.attributes.position; let sx = 0, sz = 0, k = 0;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < h) { sx += p.getX(i); sz += p.getZ(i); k++; }
  return k ? [sx / k, sz / k] : [0, 0];
}

/* ------------------------------------------------ esqueletos */
function esqueletoAve(geo, C) {
  const M = medir(geo), H = M.H, hy = C.cadera * H, ny = C.cuello * H;
  const front = M.mx.z, back = M.mn.z;
  const zc = (front + back) / 2;
  const B = {
    cuerpo: [0, hy, zc - 0.05 * M.L], cuello: [0, ny, front - 0.3 * M.L], cabeza: [0, ny + 0.17 * H, front - 0.2 * M.L],
    alaI: [C.alaX * 0.7, 0.66 * H, zc], alaD: [-C.alaX * 0.7, 0.66 * H, zc],
    pataI: [0.07 * H, hy, zc], pataD: [-0.07 * H, hy, zc], cola: [0, 0.5 * H, back + 0.3 * M.L],
  };
  const orden = ['cuerpo', 'cuello', 'cabeza', 'alaI', 'alaD', 'pataI', 'pataD', 'cola'];
  pesos(geo, 8, (v, s) => {
    const ala = C.alaAbierta ? smooth(Math.abs(v.x), C.alaX, C.alaX + 0.08) * smooth(v.y, hy, hy + 0.1 * H)
      : smooth(Math.abs(v.x), C.alaX, C.alaX + 0.06) * smooth(v.y, hy + 0.05 * H, hy + 0.15 * H) * (1 - smooth(v.y, 0.62 * H, 0.7 * H));
    const pata = 1 - smooth(v.y, hy - 0.06 * H, hy + 0.02 * H);
    const cuello = smooth(v.y, ny - 0.06 * H, ny + 0.04 * H) * smooth(v.z, zc - 0.1 * M.L, zc + 0.1 * M.L);
    const cabeza = smooth(v.y, ny + 0.1 * H, ny + 0.18 * H) * smooth(v.z, zc - 0.05 * M.L, zc + 0.15 * M.L);
    const cola = (1 - smooth(v.z, back + 0.25 * M.L, back + 0.45 * M.L)) * smooth(v.y, hy - 0.05 * H, hy + 0.1 * H) * (1 - ala);
    s[6 - (v.x > 0 ? 1 : 0)] = pata * (1 - ala);
    s[v.x > 0 ? 3 : 4] = ala * (1 - pata);
    s[1] = cuello * (1 - cabeza) * (1 - ala);
    s[2] = cabeza * (1 - ala);
    s[7] = cola * (1 - pata);
    s[0] = Math.max(0.02, 1 - pata - ala - cuello - cabeza - cola);
  });
  return { B, orden, padre: { cuello: 'cuerpo', cabeza: 'cuello', alaI: 'cuerpo', alaD: 'cuerpo', pataI: null, pataD: null, cola: 'cuerpo' }, M };
}
function esqueletoInsecto(geo, C) {
  const M = medir(geo), H = M.H;
  const zc = (M.mx.z + M.mn.z) / 2 + 0.12 * M.L, y0 = 0.55 * H;
  const B = {
    cuerpo: [0, y0, zc], cabeza: [0, y0, zc + 0.12 * M.L],
    alaDI: [C.cuerpoX, y0 + 0.1 * H, zc + 0.03], alaDD: [-C.cuerpoX, y0 + 0.1 * H, zc + 0.03],
    alaTI: [C.cuerpoX, y0 + 0.1 * H, zc - 0.08], alaTD: [-C.cuerpoX, y0 + 0.1 * H, zc - 0.08],
    cola: [0, y0, zc - 0.15 * M.L], punta: [0, y0 * 0.6, M.mn.z + 0.25 * M.L],
  };
  const orden = ['cuerpo', 'cabeza', 'alaDI', 'alaDD', 'alaTI', 'alaTD', 'cola', 'punta'];
  pesos(geo, 8, (v, s) => {
    const ala = smooth(Math.abs(v.x), C.cuerpoX, C.cuerpoX + 0.06);
    const delante = v.z > zc - 0.03 ? 1 : 0;
    const cola = (1 - smooth(v.z, zc - 0.2 * M.L, zc - 0.1 * M.L)) * (1 - ala);
    const punta = cola * (1 - smooth(v.z, M.mn.z + 0.3 * M.L, M.mn.z + 0.45 * M.L));
    const cabeza = smooth(v.z, zc + 0.08 * M.L, zc + 0.14 * M.L) * (1 - ala);
    s[delante ? (v.x > 0 ? 2 : 3) : (v.x > 0 ? 4 : 5)] = ala;
    s[6] = cola - punta; s[7] = punta; s[1] = cabeza;
    s[0] = Math.max(0.02, 1 - ala - cola - cabeza);
  });
  return { B, orden, padre: { cabeza: 'cuerpo', alaDI: 'cuerpo', alaDD: 'cuerpo', alaTI: 'cuerpo', alaTD: 'cuerpo', cola: 'cuerpo', punta: 'cola' }, M };
}
function esqueletoSerpiente(geo, C) {
  const M = medir(geo), H = M.H, y0 = C.anillo * H, N = 7;
  const B = {}, orden = [], padre = {};
  const ys = [];
  for (let i = 0; i < N; i++) {
    const y = i === 0 ? 0 : y0 + (H * 0.92 - y0) * ((i - 1) / (N - 2));
    const [x, z] = i === 0 ? [0, 0] : centroCorte(geo, y, 0.03 * H);
    const k = 's' + i; B[k] = [x, y, z]; orden.push(k); padre[k] = i ? 's' + (i - 1) : null; ys.push(y);
  }
  pesos(geo, N, (v, s) => {
    if (v.y < y0) { s[0] = 1 - smooth(v.y, y0 - 0.1 * H, y0); s[1] = 1 - s[0]; return; }
    for (let i = 1; i < N; i++) {
      const a = ys[i], b = i + 1 < N ? ys[i + 1] : H * 1.2;
      if (v.y >= a && v.y < b) { const t = (v.y - a) / (b - a); s[i] = 1 - t * 0.5; if (i + 1 < N) s[i + 1] = t * 0.5; return; }
    }
    s[N - 1] = 1;
  });
  return { B, orden, padre, M };
}

/** Carga y monta una pieza: { obj, tipo, anims, update(nombre, t, dt), dispose }. */
export async function cargarCriaturaT2(id) {
  const C = CRIATURAS_T2[id];
  if (!C) throw new Error('pieza desconocida: ' + id);
  const { scene } = await loader.loadAsync(DIR + id + '.glb');
  let mesh = null;
  scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  const geo = mesh.geometry, mat = mesh.material;
  const obj = new T.Group();
  const liberar = () => {
    geo.dispose();
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) mat[k]?.dispose();
    mat.dispose();
  };
  if (C.tipo === 'estatua') {
    const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; obj.add(m);
    return { obj, tipo: C.tipo, anims: ANIMS.estatua, tris: geo.index.count / 3, update() {}, dispose() { obj.removeFromParent(); liberar(); } };
  }
  const R = C.tipo === 'ave' ? esqueletoAve(geo, C) : C.tipo === 'insecto' ? esqueletoInsecto(geo, C) : esqueletoSerpiente(geo, C);
  const raiz = new T.Group(); obj.add(raiz);
  const hueso = {}, bones = [];
  for (const k of R.orden) {
    const b = new T.Bone(); b.name = k; hueso[k] = b; bones.push(b);
    const pa = R.padre[k] ? hueso[R.padre[k]] : null;
    const w = new T.Vector3(...R.B[k]);
    if (pa) { pa.add(b); b.position.copy(w).sub(new T.Vector3(...R.B[R.padre[k]])); } else { raiz.add(b); b.position.copy(w); }
  }
  const body = new T.SkinnedMesh(geo, mat);
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;
  obj.add(body);
  obj.updateMatrixWorld(true);
  body.bind(new T.Skeleton(bones));
  const rest = new Map(bones.map((b) => [b, b.position.clone()]));
  const H = R.M.H;
  let fase = 0, muerte = 0, golpe = 0, ultimo = '';

  function update(nombre, t, dt = 1 / 30) {
    if (nombre !== ultimo) { ultimo = nombre; muerte = 0; golpe = 0; fase = 0; }
    for (const b of bones) { b.position.copy(rest.get(b)); b.rotation.set(0, 0, 0); }
    raiz.position.set(0, 0, 0); raiz.rotation.set(0, 0, 0);
    if (nombre === 'Muerte') muerte = Math.min(1, muerte + dt / 1.2);
    if (nombre === 'Recibir golpe') golpe = (golpe + dt) % 1.2;
    const hit = nombre === 'Recibir golpe' ? Math.sin(Math.min(1, golpe / 0.35) * Math.PI) : 0;
    const vel = (ANIMS[C.tipo].find((a) => a[0] === nombre) || [0, 0])[1];
    const h = hueso;
    if (C.tipo === 'ave') {
      const hy = C.cadera * H, A = 0.42;
      const andar = nombre === 'Andar', volar = nombre === 'Volar' || nombre === 'Aletear';
      // pasos sin patinar: el pie apoyado recorre hacia atrás lo mismo que avanza el suelo (velocidad media del seno)
      if (andar) fase += dt * vel * Math.PI / (2 * hy * A);
      const sw = andar ? Math.sin(fase) : 0;
      h.pataI.rotation.x = A * sw; h.pataD.rotation.x = -A * sw;
      raiz.position.y = andar ? 0.03 * H * Math.abs(Math.cos(fase)) : 0;
      // cuello de paloma: la cabeza se queda atrás y luego avanza, con el paso
      h.cuello.rotation.x = andar ? 0.18 * Math.sin(2 * fase) : 0.04 * Math.sin(t * 1.7);
      h.cabeza.rotation.y = nombre === 'Reposo' ? 0.5 * Math.sin(t * 0.7) * smooth(Math.sin(t * 0.7), 0.2, 0.6) : 0;
      if (nombre === 'Picotear') { const k = Math.max(0, Math.sin(t * 2.4)); h.cuello.rotation.x = 0.9 * k; h.cuerpo.rotation.x = 0.35 * k; }
      if (volar) {
        const f = Math.sin(t * (nombre === 'Volar' ? 9 : 6));
        h.alaI.rotation.z = (C.alaAbierta ? 0.2 : 0.9) + 0.9 * f; h.alaD.rotation.z = -h.alaI.rotation.z;
        raiz.position.y = nombre === 'Volar' ? 0.9 + 0.08 * Math.sin(t * 9 + 1) : 0.04 * Math.max(0, f);
        if (nombre === 'Volar') { h.pataI.rotation.x = h.pataD.rotation.x = -0.9; raiz.rotation.x = 0.25; }
      } else {
        h.alaI.rotation.z = 0.03 * Math.sin(t * 1.3); h.alaD.rotation.z = -h.alaI.rotation.z;
      }
      if (nombre === 'Atacar') {
        const c = (t % 1.6) / 1.6, k = smooth(c, 0, 0.35) * (1 - smooth(c, 0.45, 0.8));
        h.alaI.rotation.z = (C.alaAbierta ? 0.3 : 1.1) * k + 0.6 * k; h.alaD.rotation.z = -h.alaI.rotation.z;
        h.cuello.rotation.x = -0.4 * k + 0.9 * smooth(c, 0.35, 0.45) * (1 - smooth(c, 0.5, 0.7));
        h.cuerpo.rotation.x = 0.25 * k;
      }
      h.cola.rotation.x = 0.06 * Math.sin(t * 2.1);
      if (hit) { h.cuerpo.rotation.x = -0.25 * hit; h.cuello.rotation.x = -0.4 * hit; h.alaI.rotation.z = 0.7 * hit; h.alaD.rotation.z = -0.7 * hit; }
    } else if (C.tipo === 'insecto') {
      const vuela = nombre !== 'Posada' && nombre !== 'Muerte';
      const alto = vuela ? C.vuelo + 0.06 * Math.sin(t * 3.1) : 0;
      raiz.position.y = alto * (1 - muerte);
      const f = vuela ? Math.sin(t * 22) : 0;
      // las alas delanteras y traseras van en contrafase, como en las libélulas
      h.alaDI.rotation.z = 0.55 * f; h.alaDD.rotation.z = -0.55 * f;
      h.alaTI.rotation.z = -0.55 * f; h.alaTD.rotation.z = 0.55 * f;
      h.cola.rotation.x = 0.05 * Math.sin(t * 2.3);
      if (nombre === 'Volar') raiz.rotation.x = 0.22;
      if (nombre === 'Lanzarse') {
        const c = (t % 1.8) / 1.8, k = smooth(c, 0.1, 0.4) * (1 - smooth(c, 0.55, 0.9));
        raiz.position.z = 0.8 * k; raiz.position.y -= 0.5 * k; raiz.rotation.x = 0.5 * k;
        h.cola.rotation.x = -0.6 * k; h.punta.rotation.x = -0.7 * k;
      }
      if (hit) { raiz.rotation.z = 0.5 * hit; raiz.position.x = 0.15 * hit; }
    } else {
      // serpiente: onda que sube por la cadena; el anillo apoyado queda quieto
      const n = bones.length;
      for (let i = 1; i < n; i++) {
        const b = bones[i], d = i / n;
        const amp = nombre === 'Ondular' ? 0.16 : nombre === 'Acechar' ? 0.05 : 0.06;
        const fr = nombre === 'Ondular' ? 2.2 : nombre === 'Acechar' ? 0.8 : 1.1;
        b.rotation.z = amp * Math.sin(t * fr - i * 0.9) * (0.4 + d);
        b.rotation.x = 0.02 * Math.sin(t * 1.3 - i * 0.6);
      }
      if (nombre === 'Acechar') for (let i = 2; i < n; i++) bones[i].rotation.x += 0.09;   // se encoge, la cabeza baja
      if (nombre === 'Atacar') {
        const c = (t % 1.8) / 1.8, carga = smooth(c, 0, 0.35) * (1 - smooth(c, 0.35, 0.42)), golpeo = smooth(c, 0.38, 0.46) * (1 - smooth(c, 0.6, 0.95));
        for (let i = 2; i < n; i++) bones[i].rotation.x += -0.12 * carga + 0.2 * golpeo;
      }
      if (nombre === 'Sisear') for (let i = 2; i < n; i++) bones[i].rotation.x -= 0.07 * (0.6 + 0.4 * Math.sin(t * 7));
      if (hit) for (let i = 1; i < n; i++) bones[i].rotation.x -= 0.08 * hit;
      if (muerte) for (let i = 1; i < n; i++) bones[i].rotation.x += 0.24 * smooth(muerte, 0, 1);
    }
    if (muerte && C.tipo !== 'serpiente') {   // cae de lado
      raiz.rotation.z = 1.45 * smooth(muerte, 0, 0.8);
      raiz.position.y = (C.tipo === 'insecto' ? 0 : 0.18 * H) * smooth(muerte, 0, 0.8);
    }
  }
  return {
    obj, tipo: C.tipo, anims: ANIMS[C.tipo], tris: geo.index.count / 3, alto: H,
    update, dispose() { body.skeleton.dispose(); obj.removeFromParent(); liberar(); },
  };
}
