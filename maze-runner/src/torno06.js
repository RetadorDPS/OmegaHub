import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { patina } from './patina06.js';
import { dock } from './suministros06.js';

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const items = ['battery', 'food', 'medkit'];
function free(root) {
  const freed = new Set();
  root?.traverse((m) => {
    if (m.isMesh && !freed.has(m.geometry)) {
      freed.add(m.geometry);
      m.geometry.dispose();
    }
  });
}
export class Torno06 {
  constructor(parent, center) {
    this.parent = parent;
    this.dock = dock({ x: center.x, y: center.z });
    this.material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  }
  async load(ticket) {
    let node;
    try {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      node = (await loader.loadAsync('models/oficios/torno.glb')).scene;
      node.traverse((m) => {
        if (m.isMesh) {
          m.material.dispose();
          m.material = this.material;
        }
      });
      if (this.ticket !== ticket) {
        free(node);
        return;
      }
      const a = {};
      for (const k of ['portico', 'rueda', 'tapa', 'filigrana', ...items]) {
        a[k] = node.getObjectByName(k);
        if (!a[k]) throw Error('Falta ' + k);
      }
      a.other = a.rueda.clone();
      node.add(a.other);
      a.rueda.position.set(-1.35, 2.159, 0.251);
      a.other.position.set(1.35, 2.159, 0.251);
      a.tapa.position.set(0, 0.919, -0.511);
      for (const k of items) a[k].position.set(0.36, 0.938, 0.083);
      patina(T, this.material, 'curtido');
      this.parts = a;
      this.node = node;
      node.name = this.dock.id;
      node.visible = false;
      this.parent.add(node);
    } catch (e) {
      free(node);
      if (this.ticket === ticket) {
        this.ticket = null;
        this.retry = performance.now() + 30000;
        console.warn(this.dock.id, e);
      }
    }
  }
  update(g, profile, col) {
    const c = g.camp,
      p = g.player,
      d = c?.delivery,
      t = c?.supplyT;
    if (!d || !t || g.intro) {
      if (this.ticket || this.fallback) this.release();
      return 0;
    }
    const range = p.floor ? Infinity : Math.hypot(p.x - this.dock.x, p.y - this.dock.y);
    if (range > 43) {
      if (this.ticket || this.fallback) this.release();
      return 0;
    }
    if (!this.node) {
      if (!this.ticket && range < 34 && !(this.retry > performance.now())) {
        this.ticket = { start: performance.now() };
        this.load(this.ticket);
      }
      if (range < 34 && t === 6 && (!this.ticket || performance.now() - this.ticket.start > 350))
        this.backup(d.type);
      if (this.fallback) this.fallback.visible = t === 6;
      return 0;
    }
    if (this.fallback) this.clearBackup();
    const a = this.parts,
      n = this.node;
    const progress = t > 3 ? 9 - t : t;
    n.visible = range < 36 && progress > 0;
    if (!n.visible) {
      this.detach();
      return 0;
    }
    if (progress === 3 && this.seated && this.col === col && !d.taken && a[d.type]?.visible) {
      this.shade(profile, range, g.dayFactor, 1);
      return 1;
    }
    this.seated = progress === 3;
    const lift = ease((progress - 0.42) / 2.07);
    const oscillation = -Math.sin((progress - 2.49) * 17) * 0.049 * (1 - ease((progress - 2.49) / 0.5));
    n.position.set(this.dock.x, -3.04 * (1 - lift) + (lift === 1 ? oscillation : 0), this.dock.y);
    a.rueda.rotation.z = lift * 7.7;
    a.other.rotation.z = -lift * 7.7;
    // La carga descansa sobre el arcón. Sólo se abate la protección en vacío.
    a.tapa.rotation.x = d.taken ? (Math.PI / 2) * (1 - ease((progress - 2.28) / 0.7)) : 0;

    for (const k of items) a[k].visible = !d.taken && d.type === k;
    this.shade(profile, range, g.dayFactor, lift);
    n.updateMatrixWorld(true);
    if (!this.col && col) {
      this.col = col;
      this.collider = a.portico.children[0];
      col.push(this.collider);
    }
    return ease(progress / 0.48);
  }
  shade(profile, range, day, lift) {
    this.parts.filigrana.visible =
      range < (profile.quality < 0.7 ? 4 : profile.quality < 1 ? 8 : profile.dprMax > 2 ? 19 : 13);
    this.material.color.setScalar((0.57 + 0.43 * (day ?? 1)) * (0.32 + 0.68 * lift) * 1.16);
  }
  // Una descarga interrumpida nunca deja un obstáculo invisible.
  backup(type) {
    if (this.fallback) return;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#452c1c';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#c48c4e';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, 248, 56);
    ctx.fillStyle = '#ffdd96';
    ctx.textAlign = 'center';
    ctx.font = 'bold 27px serif';
    ctx.fillText({ medkit: 'BOTIQUÍN', food: 'RACIÓN', battery: 'BATERÍA' }[type], 128, 41);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const m = (this.fallback = new T.Mesh(
      new T.BoxGeometry(3.75, 0.95, 1.31),
      new T.MeshBasicMaterial({ map }),
    ));
    m.position.set(this.dock.x, 0.48, this.dock.y);
    this.parent.add(m);
  }
  clearBackup() {
    const m = this.fallback;
    if (!m) return;
    m.removeFromParent();
    m.geometry.dispose();
    m.material.map.dispose();
    m.material.dispose();
    this.fallback = null;
  }
  detach() {
    if (!this.col) return;
    const i = this.col.indexOf(this.collider);
    if (i >= 0) this.col.splice(i, 1);
    this.col = this.collider = null;
  }
  release() {
    this.clearBackup();
    this.seated = false;
    this.detach();
    this.ticket = null;
    if (this.node) {
      this.node.removeFromParent();
      free(this.node);
      this.parts = this.node = null;
    }
  }
  dispose() {
    this.release();
    this.material.dispose();
  }
}

// El integrador espera esta promesa antes de iniciar la rutina. El stock
// del comerciante y la entrega del corredor tienen ciclos independientes.
export async function preparePorters() {
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync('models/oficios/fardo.glb');
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  scene.traverse((m) => {
    if (m.isMesh) {
      m.material.dispose();
      m.material = material;
    }
  });
  const active = new Set();
  function drop(actor) {
    active.delete(actor);
    actor.userData.parcel06?.removeFromParent();
    delete actor.userData.parcel06;
  }
  return {
    lift(actor, vendor = 'fardo') {
      if (!actor.userData.look || active.has(actor)) return;
      const item = (scene.getObjectByName(vendor) || scene.getObjectByName('fardo')).clone();
      item.position.set(0, 0.94, 0.46);
      actor.add(item);
      actor.userData.parcel06 = item;
      active.add(actor);
    },
    drop,
    dispose() {
      for (const actor of active) drop(actor);
      free(scene);
      material.dispose();
    },
  };
}

// Tres capturas ortográficas del mismo lote de Blender. El atlas se decodifica
// una vez en CPU. Reciclamos las texturas de los sprites, también si la carga
// termina después del arranque. Sin red se mantienen los pictogramas anteriores.
export function bakePickups(sprites) {
  new T.ImageLoader().load('textures/suministros06.webp', (image) => {
    if (image.width !== 768 || image.height !== 256) return;
    for (const [i, key] of ['food', 'medkit', 'battery'].entries()) {
      const tex = sprites[key],
        ctx = tex.image.getContext('2d');
      ctx.clearRect(0, 0, 256, 256);
      ctx.fillStyle = '#160f0991';
      ctx.beginPath();
      ctx.ellipse(128, 236, 82, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(image, i * 256, 0, 256, 256, 0, 0, 256, 256);
      tex.userData.supply06 = true;
      tex.needsUpdate = true;
    }
  });
}
