import * as T from '../vendor/three.module.js';
import { clone } from '../vendor/SkeletonUtils.js';
import { loadActors } from './actor3d.js';
import { vestirEnemigo } from './tripo01.js';
import { cargarCriaturaT2 } from './criaturasT2.js';

const clamp = x => Math.max(0,Math.min(1,x));
// Diferencia de suela en reposo, medida sobre las mallas con Idle_Loop.
const soles={bosque:.12,campana:.06,'corona-nocturna':.08,'demonio-alado':.25,'demonio-guardia':.09,
  espectro:.06,'esqueleto-asta':.08,'esqueleto-pesado':.19,golem:.1,'licantropo-guerrero':.1,
  licantropo:.08,'minotauro-martillo':.17,minotauro:.07,oyente:.16};
export async function biped(id) {
  const lib = await loadActors();
  const obj = new T.Group(), root = clone(lib.m);
  obj.add(root);
  obj.userData.root = root;
  const skin = await vestirEnemigo(obj,id);
  const old = [];
  root.traverse(o=>{ if(o.isMesh) old.push(o); });
  for (const o of old) { o.skeleton?.dispose(); o.removeFromParent(); }
  const pelvis = root.getObjectByName('pelvis');
  const mixer = new T.AnimationMixer(root), actions = new Map();
  let phase=0, last='';
  const raw = pelvis.position.clone();
  return {obj, update(g,t,dt,speed) {
    const a=g.atk;
    let clip=speed>3?'Jog_Fwd_Loop':speed>.22?'Walk_Loop':'Idle_Loop', time;
    phase=(phase+Math.min(6,speed)*dt/(speed>3?3.5:1.55))%1;
    if (g.dead) { clip='Death01'; time=clamp(g.deadT/1.35); }
    else if (a) {
      clip=a.kind==='slam'?'Sword_Attack':a.kind==='spit'?'OverhandThrow':a.kind==='swipe'?'Melee_Hook':'Punch_Cross';
      time=a.phase==='wind'?.05+.28*clamp(a.t/a.wind):a.phase==='strike'?.33+.24*clamp(a.t/a.dur):.57+.4*clamp(a.t/a.rec);
    } else if (g.hitT>0) { clip='Hit_Chest'; time=clamp(1-g.hitT/.25)*.66; }
    else if (speed>.22) time=phase;
    if (!actions.has(clip)) {
      const action=mixer.clipAction(lib.clips.get(clip));
      action.play(); action.paused=true; action.setEffectiveWeight(0);
      actions.set(clip,action);
    }
    const action=actions.get(clip), length=action.getClip().duration;
    action.time=time==null?t%length:Math.min(.998,time)*length;
    for(const [name,ac] of actions){
      const target=name===clip?1:0;
      ac.setEffectiveWeight(T.MathUtils.lerp(ac.getEffectiveWeight(),target,last?Math.min(1,dt*15):1));
    }
    last=clip;
    pelvis.position.copy(raw);
    mixer.update(0);
    raw.copy(pelvis.position);
    pelvis.position.multiplyScalar(skin.ratio);
    pelvis.position.z+=(soles[id]||0)*(g.dead?1-clamp(g.deadT):1);
    skin.mesh.material.emissive?.setRGB(g.hitT>0?.48:a?.phase==='wind'?.18:0,.005,0);
  }, dispose(){mixer.stopAllAction(); mixer.uncacheRoot(root); skin.dispose();}};
}

async function body(id) {
  if (id!=='abismo') return biped(id);
  const r=await cargarCriaturaT2(id);
  return {obj:r.obj,dispose:r.dispose,update(g,t,dt,speed) {
    r.update(g.dead?'Muerte':g.atk?.phase==='wind'?'Sisear':g.atk?'Atacar':g.hitT>0?'Recibir golpe':speed>.15?'Ondular':'Reposo',t,dt);
  }};
}

// Mantener la silueta anterior hasta que haya geometría. Liberar también peticiones tardías.
export class ExpeditionModel {
  constructor(g, fallback) {
    this.variant=g.variant; this.form=g.form; this.fallback=fallback;
    this.root=new T.Group(); this.root.add(fallback.root);
    this.x=g.x; this.y=g.y; this.yaw=0; this.age=0;
  }
  dispose(){this.gone=true; this.body?.dispose(); this.fallback?.dispose();}
  update(g,t,dt,dist) {
    if(!this.request && dist<39) {
      this.request=true;
      (this.bodyFn ? this.bodyFn() : body(this.form)).then(view=>{   // G2·S03: un cuerpo propio (el Guardián de la vista)
        if(this.gone){view.dispose();return;}
        this.body=view; this.root.add(view.obj);
        this.root.remove(this.fallback.root); this.fallback.dispose(); this.fallback=null;
      }).catch(e=>console.warn('Modelo de reserva',this.form,e));
    }
    if(!this.body){this.fallback.update(g,t,dt); return;}
    const obj=this.body.obj, dx=g.x-this.x, dy=g.y-this.y;
    const step=Math.hypot(dx,dy), a=g.atk;
    this.x=g.x; this.y=g.y;
    const yaw=a?Math.atan2(a.dy,a.dx):step>.0001?Math.atan2(dy,dx):g.fx!=null?Math.atan2(g.fy,g.fx):this.yaw;
    this.yaw+=Math.atan2(Math.sin(yaw-this.yaw),Math.cos(yaw-this.yaw))*Math.min(1,dt*13);
    obj.rotation.y=Math.PI/2-this.yaw;
    obj.position.set(g.x,(g.jumpH||0)-Math.max(0,(g.dead?g.deadT:0)-1.65)*1.6,g.y);
    this.age+=dt;
    this.travel=(this.travel||0)+step;
    if(dist>22 && this.age<.06 && !a && !g.dead)return;
    this.body.update(g,t,this.age,this.travel/Math.max(.001,this.age));
    this.age=this.travel=0;
  }
}
