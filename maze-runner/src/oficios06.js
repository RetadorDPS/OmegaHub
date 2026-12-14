import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';

// Coordenadas de World (y horizontal). Precisión del vano incluso en plantas impares.
// Los puntos se derivan en cada carga y no se escriben en la partida.
export function oficios(huts) {
  let square = 0;
  return huts
    .map((h) => {
      const { x0, y0, w, h: depth, door } = h;
      const key =
        h.kind === 'main' ? 'lonja' : w === 9 ? 'teo' : w === 7 ? 'silas' : ['brann', 'mara'][square++];
      if (!key) return null;
      const [dx, dy] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[door];
      const x = x0 + w / 2,
        y = y0 + depth / 2,
        span = dx ? depth : w,
        len = dx ? w : depth;
      const local = (u, z) => ({ x: x + dy * u + dx * (z - len / 2), y: y - dx * u + dy * (z - len / 2) });
      const doorOffset = -(span % 2) * 0.5 * (dy - dx);
      return {
        id: 'area.oficio.' + key,
        key,
        vendor: key === 'lonja' ? null : key,
        span,
        len,
        x,
        y,
        yaw: Math.atan2(dx, dy),
        entry: local(doorOffset, len - 0.5),
        work: { ...local(-0.73, 1.51), dir: Math.atan2(-dy, -dx) },
        visit: { ...local(0.44, 2.4), dir: Math.atan2(-dy, -dx) },
        focus: { ...local(0, 0.82), height: 1.04 },
      };
    })
    .filter(Boolean);
}
export class Oficios06 {
  constructor(huts, parent, exterior) {
    this.exterior = exterior;
    this.frustum = new T.Frustum();
    this.matrix = new T.Matrix4();
    this.parent = parent;
    this.rooms = oficios(huts);
    for (const r of this.rooms) {
      r.door = new T.Box3().setFromCenterAndSize(
        new T.Vector3(r.entry.x, 1.42, r.entry.y),
        new T.Vector3(2.42, 3.2, 2.42),
      );
    }
    this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    this.material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  }
  // Un atlas para los establecimientos activos. Las fachadas E/O tienen
  // su propia planta en las tres cabañas rectangulares.
  atlas() {
    if (typeof document === 'undefined' || this.material.map) return;
    if (!this.pending) {
      const job = new T.TextureLoader()
        .loadAsync('textures/oficios06.webp')
        .then((map) => {
          if (this.pending !== job) return map.dispose();
          map.flipY = false;
          map.colorSpace = T.SRGBColorSpace;
          this.material.map = map;
          this.material.needsUpdate = true;
        })
        .finally(() => {
          if (this.pending === job) this.pending = null;
        });
      this.pending = job;
    }
    return this.pending;
  }
  unloadAtlas() {
    if (this.rooms.some((r) => r.job || r.node)) return;
    this.pending = null;
    this.material.map?.dispose();
    this.material.map = null;
  }
  async load(room, job) {
    const ew = room.span !== room.len && Math.abs(Math.sin(room.yaw)) > 0.5;
    const url = 'models/oficios/' + room.key + (ew ? '-ew' : '') + '.glb';
    const results = await Promise.allSettled([this.loader.loadAsync(url), this.atlas()]);
    const failed = results.find((p) => p.status === 'rejected');
    const lost = room.job !== job;
    const back = results[0].value?.scene;
    back?.traverse((m) => {
      if (!m.isMesh) return;
      m.material.dispose();
      if (lost || failed) m.geometry.dispose();
      else m.material = this.material;
    });
    if (lost) return;
    room.job = null;
    if (failed) {
      room.retry = performance.now() + 30000;
      this.unloadAtlas();
      console.warn(room.id, failed.reason);
      return;
    }
    const g = new T.Group();
    g.name = room.id;
    g.position.set(room.x, 0, room.y);
    g.rotation.y = room.yaw;
    back.position.z = -room.len / 2;
    g.add(back);
    this.parent.add(g);
    room.node = g;
  }
  release(room) {
    room.job = null;
    room.node?.removeFromParent();
    room.node?.traverse((m) => {
      if (m.isMesh) m.geometry.dispose();
    });
    room.node = null;
    this.unloadAtlas();
  }
  // Si el vano no toca el frustum, un observador fuera no ve los muebles
  // y uno completamente dentro no ve la vegetación del claro. Mantener
  // muros, techo y entramado siempre activos y no tocar los colisionadores.
  visibility(camera) {
    this.exterior.visible = true;
    let ready = false;
    for (const r of this.rooms) {
      if (!r.node?.visible) continue;
      if (!ready) {
        camera.updateMatrixWorld();
        this.frustum.setFromProjectionMatrix(
          this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        );
        ready = true;
      }
      if (this.frustum.intersectsBox(r.door)) continue;
      const a = camera.position;
      const dx = a.x - r.x,
        dz = a.z - r.y;
      const u = Math.abs(dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw)) - r.span / 2;
      const v = Math.abs(dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw)) - r.len / 2;
      if (Math.max(u, v) < -0.75 && a.y < 2.66) this.exterior.visible = false;
      if (Math.max(u, v) > 0.18) r.node.visible = false;
    }
  }
  update(p, day) {
    this.material.color.setScalar(0.64 + 0.36 * day);
    for (const room of this.rooms) {
      const d = p.floor ? Infinity : Math.hypot(p.x - room.x, p.y - room.y);
      if (d > room.len / 2 + 13) {
        if (room.node || room.job) this.release(room);
      } else if (room.node) {
        room.node.visible = d < room.len / 2 + 7;
      } else if (!room.job && d < room.len / 2 + 9 && !(room.retry > performance.now())) {
        room.job = {};
        this.load(room, room.job);
      }
    }
  }
  dispose() {
    for (const room of this.rooms) this.release(room);
    this.material.dispose();
  }
}
