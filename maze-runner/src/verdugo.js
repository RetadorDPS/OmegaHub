/* =============================================================
   EXP-01B · §5C — El Verdugo del Paso.

   Un esqueleto guerrero de tres metros y medio que arrastra una espada
   gigante. Hace su ronda por la encrucijada del Paso del Verdugo
   (r03.s03), que controla el acceso a tres sectores peligrosos. Se le OYE
   antes de verlo: la punta de la espada raspa la piedra (sonido
   posicional, 120 u de alcance, atenuado por los muros como todo el audio).

   Comportamiento (real, no decorado):
     · ronda: recorre los 12 puntos de su anillo (worldx3 → s.patrol), lento;
     · vista: sólo con línea de visión (los muros y las columnas le tapan);
       a cubierto, o agachado a más de 6 u, no te ve;
     · caza: si te ve a menos de 13 u va a por ti, sin alejarse más de 22 u
       de donde te vio; si te pierde 3 s, vuelve a la ronda;
     · golpe: alza la espada (0,85 s, se oye y se ve: hay tiempo de
       apartarse o esquivar) y la deja caer: mucho daño y empujón;
     · la unidad de combate se guarda como las demás criaturas. El estado
       transitorio del golpe se reinicia al cargar para no matar al cargar.
   ============================================================= */
import { biped } from './expedition3d.js';
import * as THREE from '../vendor/three.module.js';

const SPEED = 1.25, CHASE = 2.3, SEE = 13, LEASH = 22, REACH = 3.3, CONE = Math.cos(1.1);
const WINDUP = 0.85, STRIKE = 0.25, RECOVER = 1.6, DMG = 42, RADIUS = 0.9, TIP = 2.6;

export class Verdugo {
  /** Crea el Verdugo del mundo de la partida (o null si no hay Paso del Verdugo). */
  static from(game) {
    const s = game.world?.sectors?.find((q) => q.arch === 'verdugo');
    if (!s || !(s.patrol?.length >= 3)) return null;
    return new Verdugo(game, s);
  }

  constructor(game, s) {
    this.g = game; this.sid = s.id; this.path = s.patrol; this.k = 1;
    [this.x, this.y] = this.path[0];
    this.floor = s.floor || 0; this.yaw = 0; this.st = 'patrol'; this.t = 0; this.lost = 0;
    this.pose = 0; this.dragT = 0.5; this.home = null; this.model = null; this.moving = false; this.stuck = 0;
  }

  /** La punta de la espada, detrás y a la derecha (de ahí sale el raspado). */
  tip() { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return { x: this.x - c * TIP + s * 0.6, y: this.y - s * TIP - c * 0.6 }; }

  _sees(p, d) {
    if (p.floor !== this.floor || p.health <= 0 || d > SEE) return false;
    if (p.crouch && d > 6) return false;
    const w = this.g.world, n = Math.ceil(d / 0.5);
    for (let i = 1; i < n; i++) {
      const t = i / n, x = this.x + (p.x - this.x) * t, y = this.y + (p.y - this.y) * t;
      if (w.isBlocked(this.floor, Math.floor(x), Math.floor(y), true)) return false;
    }
    return true;
  }

  _walk(tx, ty, v, dt) {
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
    if (d < 0.05) { this.moving = false; return d; }
    const want = Math.atan2(dy, dx);
    let da = ((want - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.yaw += Math.max(-2.2 * dt, Math.min(2.2 * dt, da));
    const step = Math.min(d, v * dt), w = this.g.world;
    const nx = this.x + (dx / d) * step, ny = this.y + (dy / d) * step;
    if (!w.circleBlocked(this.floor, nx, ny, RADIUS)) { this.x = nx; this.y = ny; }
    else if (!w.circleBlocked(this.floor, nx, this.y, RADIUS)) this.x = nx;
    else if (!w.circleBlocked(this.floor, this.x, ny, RADIUS)) this.y = ny;
    else { this.stuck += dt; return d; }      // atascado contra una columna: que decida quien llama
    this.stuck = 0; this.moving = true;
    return d;
  }

  update(dt) {
    const g = this.g, p = g.player;
    if (!p || g.state !== 'play') return;
    const u=this.unit;
    if (u) {
      if (u.dead) { u.deadT+=dt; this.moving=false; return; }
      this.x=u.x; this.y=u.y;
      for(const key of ['hitT','crackT','exposedT','sunderT','weakT','slowT','frozenT']) {
        if(u[key]>0) u[key]=Math.max(0,u[key]-dt);
      }
      if(u.burnT>0 || u.bleedT>0) {
        u._dotT=(u._dotT||0)+dt;
        if(u._dotT>=.5) {
          u._dotT-=.5;
          g.combat?.damageGriever(u,(u.burnT>0?4:0)+(u.bleedT>0?2:0),0,0,{type:'dot'});
          if(u.dead)return;
        }
        if(u.burnT>0)u.burnT-=dt;
        if(u.bleedT>0)u.bleedT-=dt;
      }
      if(u.frozenT>0){this.moving=false;return;}
      if(u.slowT>0)dt*=.7;
      u.stunFat=Math.max(0,(u.stunFat||0)-dt*.4);
      u.stun=Math.max(0,u.stun-dt);
      if (u.stun>0 && this.st!=='strike') {
        this.moving=false;
        if(this.st==='windup'){ this.st='recover'; this.t=0; this.pose=0; u.atk=null; }
        return;
      }
    }
    const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1e-6;
    const sees = this._sees(p,d) && !g.wx?.refugeAt?.(this.floor,p.x,p.y,1);
    const rage = u && u.hp<=u.maxHp*.42;
    if (rage && !u.enraged) {
      u.enraged=true;
      if (d<20 && this.floor===p.floor) g.toast?.('El Verdugo acelera. Esquiva de lado y golpea al recuperar.',3);
    }
    this.t += dt;
    this.moving = false;
    switch (this.st) {
      case 'patrol': {
        const [tx, ty] = this.path[this.k];
        if (this._walk(tx, ty, SPEED, dt) < 0.7 || this.stuck > 1.5) { this.k = (this.k + 1) % this.path.length; this.stuck = 0; }
        if (sees) { this.st = 'hunt'; this.home = { x: this.x, y: this.y }; this.lost = 0; g.audio?.play?.('world.swordLift', { x: this.x, y: this.y, z: 2, floor: this.floor }); }
        break;
      }
      case 'hunt': {
        this.lost = sees ? 0 : this.lost + dt;
        const far = Math.hypot(this.x - this.home.x, this.y - this.home.y) > LEASH;
        if (this.lost > 3 || far) { this.st = 'return'; break; }
        const facing = (dx * Math.cos(this.yaw) + dy * Math.sin(this.yaw)) / d > CONE;
        if (sees && d < REACH && facing && (!u || !g.attackSlotFree || g.attackSlotFree(u))) { this.st = 'windup'; this.t = 0; g.audio?.play?.('world.swordLift', { x: this.x, y: this.y, z: 2.5, floor: this.floor }); break; }
        if (sees) this._walk(p.x, p.y, CHASE*(rage?1.32:1), dt);
        else this._walk(this.home.x, this.home.y, SPEED, dt);
        break;
      }
      case 'windup': {
        // gira despacio hacia ti mientras alza la espada: hay tiempo de salir del cono
        const want = Math.atan2(dy, dx);
        let da = ((want - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        this.yaw += Math.max(-0.9 * dt, Math.min(0.9 * dt, da));
        this.pose = Math.min(1, this.t / WINDUP);
        if (this.t >= WINDUP) { this.st = 'strike'; this.t = 0; }
        break;
      }
      case 'strike': {
        this.pose = Math.max(0, 1 - this.t / STRIKE);
        if (this.t >= STRIKE) {
          const facing = (dx * Math.cos(this.yaw) + dy * Math.sin(this.yaw)) / d > Math.cos(0.7);
          if (sees && d < REACH + .5 && facing && (p.z||0)<2.1) {
            const mul = {facil:.64,normal:1,dificil:1.16,pesadilla:1.3}[g.difficulty]||1;
            g.damagePlayer?.(Math.round(DMG*mul*(u?.weakT>0?.75:1)),dx/d,dy/d,1.6,u||this);
          }
          const t = this.tip(), c = Math.cos(this.yaw), s = Math.sin(this.yaw);
          g.audio?.play?.('world.swordSlam', { x: this.x + c * 2.4, y: this.y + s * 2.4, z: 0.3, floor: this.floor });
          if (d < 12) g.camKick = { x: 0, y: -0.08 * (1 - d / 12), t: 0.25 };
          void t;
          this.st = 'recover'; this.t = 0;
        }
        break;
      }
      case 'recover': {
        this.pose = 0;
        if (this.t >= RECOVER) { this.st = sees ? 'hunt' : 'return'; this.t=0; }
        break;
      }
      case 'return': {
        // al punto de la ronda más cercano, y a seguir
        let bi = 0, bd = 1e9;
        this.path.forEach(([x, y], i) => { const q = Math.hypot(x - this.x, y - this.y); if (q < bd) { bd = q; bi = i; } });
        if (this._walk(this.path[bi][0], this.path[bi][1], SPEED, dt) < 0.8 || this.stuck > 1.5) { this.st = 'patrol'; this.k = (bi + 1) % this.path.length; }
        if (sees && d < SEE * 0.8) { this.st = 'hunt'; this.home = { x: this.x, y: this.y }; this.lost = 0; }
        break;
      }
    }
    if (u) {
      u.x=this.x; u.y=this.y; u.fx=Math.cos(this.yaw); u.fy=Math.sin(this.yaw);
      u.state=this.st==='patrol'||this.st==='return'?0:1;
      const phase=this.st==='windup'?'wind':this.st;
      if (phase==='wind'||phase==='strike'||phase==='recover') {
        const a=u.atk ||= {kind:'slam',wind:WINDUP,dur:STRIKE,rec:RECOVER};
        Object.assign(a,{phase,t:this.t,dx:u.fx,dy:u.fy});
      } else u.atk=null;
    }
    // el raspado de la punta, mientras anda (se oye antes de verlo)
    if (this.moving) {
      this.dragT -= dt;
      if (this.dragT <= 0) {
        const t = this.tip();
        g.audio?.play?.('world.swordDrag', { x: t.x, y: t.y, z: 0.15, floor: this.floor });
        this.dragT = (this.st === 'hunt' ? 1.5 : 2.1) + Math.random() * 0.4;
      }
    }
    // no se le atraviesa: empuja al corredor fuera de su cuerpo
    if (p.floor === this.floor && d < RADIUS + 0.45) {
      const k = (RADIUS + 0.45 - d), nx = p.x + (dx / d) * k, ny = p.y + (dy / d) * k;
      if (!g.world.circleBlocked(p.floor, nx, ny, p.radius || 0.35)) { p.x = nx; p.y = ny; }
    }
  }

  /** Sustituye el cuerpo provisional por el modelo de la M13-B (Object3D, mirando a +z, pies en 0). */
  setModel(obj) { this.model = obj; if (this.view) this.view.setModel(obj); }

  /** Lo llama el render en cada fotograma. */
  sync3d(scene) {
    if (!this.view) this.view = new VerdugoView(scene, this);
    this.view.update(this);
  }

  dispose() { this.view?.dispose(); this.view = null; }
}

/* ------------------------------------------------------------ vista */
class VerdugoView {
  constructor(scene, v) {
    this.scene = scene;
    this.root = new THREE.Group(); this.root.name = 'verdugo';
    this.body = provisionalBody(); this.root.add(this.body.group);
    scene.add(this.root);
    this.marks = dragMarks(v); if (this.marks) scene.add(this.marks);
    if (v.model) this.setModel(v.model);
  }
  setModel(obj) {
    this.root.remove(this.body.group);
    this.root.add(obj);
    this.custom = obj;
  }
  update(v) {
    const p = v.g.player;
    this.root.visible = !p || (p.floor === v.floor && Math.abs(p.x - v.x) + Math.abs(p.y - v.y) < 160);
    if (this.marks) this.marks.visible = !p || p.floor === v.floor;
    if(v.unit?.dead && v.unit.deadT>1.5) this.root.visible=false;
    if (!this.root.visible) return;
    if (!this.pending && !this.custom && v.unit && Math.hypot(p.x-v.x,p.y-v.y)<43) {
      this.pending=true;
      biped('esqueleto-pesado').then(r=>{
        if(this.disposed){r.dispose();return;}
        this.rig=r; r.obj.scale.setScalar(1.46); this.setModel(r.obj);
        this.hand=r.obj.getObjectByName('hand_r');
        this.root.add(this.body.sword);
        this.point=new THREE.Vector3();
      }).catch(e=>console.warn('Verdugo de reserva',e));
    }
    this.root.position.set(v.x, 0, v.y);
    this.root.rotation.y = Math.PI / 2 - v.yaw;     // +z del modelo = rumbo
    if (this.rig) {
      const t=performance.now()/1000, dt=Math.min(.1,t-(this.prev??t)); this.prev=t;
      this.rig.update(v.unit,t,dt,v.moving?(v.st==='hunt'?2.4:1.2):0);
      const sword=this.body.sword;
      this.hand.getWorldPosition(this.point);
      sword.position.copy(this.root.worldToLocal(this.point));
      const drag=Math.acos(Math.min(1,Math.max(0,sword.position.y/3.85)));
      const up=3.12, slam=2*Math.PI-drag;
      const k=Math.min(1,Math.max(0,(v.t-.48)/(RECOVER-.48)));
      sword.rotation.x=v.st==='windup'?drag+(up-drag)*v.pose:v.st==='strike'?up+(slam-up)*(1-v.pose):
        v.st==='recover'?slam+(drag-slam)*k:drag;
      return;
    }
    if (this.custom) return;
    // provisional: tres posturas del brazo y la espada (ángulos en el eje x):
    //   arrastre (la punta toca el suelo detrás) · alzada sobre la cabeza · golpe delante
    const b = this.body, sway = v.moving ? Math.sin(v.t * 3.2) * 0.04 : 0;
    const DRAG = [-0.25, 1.43], UP = [-2.85, 4.94], SLAM = [-1.3, 6.42];
    const mix = (a, c, k) => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k];
    let q = DRAG;
    if (v.st === 'windup') q = mix(DRAG, UP, v.pose);
    else if (v.st === 'strike') q = mix(UP, SLAM, Math.min(1, v.t / 0.25));
    else if (v.st === 'recover') q = mix(SLAM, DRAG, Math.max(0, Math.min(1, (v.t - 0.8) / 0.8)));
    b.arm.rotation.x = q[0];
    b.sword.rotation.x = q[1];
    b.group.rotation.z = sway;
  }
  dispose() {
    this.disposed=true; this.rig?.dispose(); this.scene.remove(this.root);
    if(this.marks){this.scene.remove(this.marks);this.marks.geometry.dispose();this.marks.material.dispose();}
    const release=o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}};
    this.body.group.traverse(release);
    if(this.rig)this.body.sword.traverse(release);
  }
}

// PROVISIONAL (hasta el modelo de la M13-B): túnica rota, costillas, calavera
// y una espada de 4 u. Altura ~3,5 u.
function provisionalBody() {
  const bone = new THREE.MeshLambertMaterial({ color: 0x8c8272 });
  const cloth = new THREE.MeshLambertMaterial({ color: 0x17130f });
  const iron = new THREE.MeshPhongMaterial({ color: 0x3c3d40, specular: 0x8a8a8a, shininess: 40 });
  const group = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m; };
  add(new THREE.CylinderGeometry(0.55, 0.95, 2.1, 9, 1, true), cloth, 0, 1.05, 0);            // túnica
  add(new THREE.CylinderGeometry(0.5, 0.55, 0.9, 9), cloth, 0, 2.35, 0);                        // pecho
  for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.42 - i * 0.03, 0.035, 5, 14, Math.PI), bone, 0, 2.15 + i * 0.17, 0.12, 0, 0, 0);
  add(new THREE.BoxGeometry(1.5, 0.28, 0.55), cloth, 0, 2.85, 0);                               // hombros
  const skull = add(new THREE.SphereGeometry(0.34, 12, 10), bone, 0, 3.25, 0.05);
  skull.scale.set(1, 1.15, 1.1);
  for (const sx of [-0.12, 0.12]) add(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0x090605 }), sx, 3.28, 0.36);
  add(new THREE.ConeGeometry(0.5, 0.75, 9), cloth, 0, 3.55, -0.08, -0.25);                      // capucha
  add(new THREE.CylinderGeometry(0.09, 0.07, 1.4, 6), bone, -0.72, 2.15, 0, 0, 0, 0.15);        // brazo izquierdo colgando
  // brazo derecho con la espada (pivote en el hombro)
  const arm = new THREE.Group(); arm.position.set(0.75, 2.75, 0); group.add(arm);
  add(new THREE.CylinderGeometry(0.1, 0.08, 1.3, 6), bone, 0, -0.65, 0, 0, 0, 0, arm);
  const sword = new THREE.Group(); sword.position.set(0, -1.3, 0); arm.add(sword);
  add(new THREE.BoxGeometry(0.1, 0.5, 0.1), iron, 0, 0.05, 0, 0, 0, 0, sword);                  // puño
  add(new THREE.BoxGeometry(0.7, 0.1, 0.14), iron, 0, -0.22, 0, 0, 0, 0, sword);                // guarda
  add(new THREE.BoxGeometry(0.06, 3.6, 0.32), iron, 0, -2.05, 0, 0, 0, 0, sword);               // hoja
  return { group, arm, sword };
}

// surcos de la punta en el suelo a lo largo de toda la ronda (dos rayas
// oscuras finas): el rastro dice por dónde pasa antes de que aparezca
function dragMarks(v) {
  const pts = v.path, pos = [];
  if (!pts?.length) return null;
  for (const off of [-0.12, 0.1]) {
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      // detrás del Verdugo y a su derecha: la misma línea, desplazada
      const ox = nx * (0.6 + off), oy = ny * (0.6 + off), w = 0.05;
      const a0 = [ax + ox - nx * w, ay + oy - ny * w], a1 = [ax + ox + nx * w, ay + oy + ny * w];
      const b0 = [bx + ox - nx * w, by + oy - ny * w], b1 = [bx + ox + nx * w, by + oy + ny * w];
      pos.push(a0[0], 0.02, a0[1], b0[0], 0.02, b0[1], b1[0], 0.02, b1[1], a0[0], 0.02, a0[1], b1[0], 0.02, b1[1], a1[0], 0.02, a1[1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x15120f, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.name = 'verdugo-surcos';
  return m;
}
