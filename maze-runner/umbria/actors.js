import * as T from '../vendor/three.module.js'
import {loadActors,buildActor,animateActor} from '../src/actor3d.js'
import {makeWeapon,bowDraw,makeArrow} from '../src/weaponmodels.js'
import {setCharacterBlade,setCharacterBow,setCharacterShield} from '../src/character3d.js'
import {WEAPON_DEFS as items} from '../src/data/items.js'
import {ARMOR} from '../src/camp.js'
import {inlay07} from '../src/designs/buril07.js'
import {wild05} from '../src/faunaOrganica.js'
import {guardian} from '../art05/colosos.js'
import {scorpion} from '../art05/alacran.js'
import {Batch} from './obra.js'

const V=T.Vector3, PI=Math.PI
export const stock={
 Espadas:['espada_bronce','espada_peregrino','alfanje','espada_brann','mandoble_ruinas'],
 Dagas:['daga_hueso','estilete','daga_ritual'],
 Hachas:['hachuela','hacha_barbada','hacha_doble'],
 Lanzas:['lanza_tosca','lanza_hoja','lanza_cazador'],
 Arcos:['arco_rama','arco_tendon','arco_brann','arco_cruel'],
 Bastones:['baston_herrado','baston_aprendiz','vara_cristal','baculo_brasas'],
 Escudos:['rodela_cuero','escudo_tablas','escudo_cometa','escudo_hueso'],
 Tocados:['casco_cuero','casco_explorador','casco_griever','casco_cazador','casco_hueso','casco_brann','casco_guerrero','casco_cruel']
}
export const sets={Vigía:'explorador',Cetrero:'cazador',Osario:'hueso',Bastión:'guerrero',Astrolabio:'antiguo',Corona:'brann'}
export const slots={head:'Cabeza',torso:'Coraza',hands:'Guantes',legs:'Grebas',feet:'Botas'}
export function suit(id){
 return {head:'casco_'+id,torso:id==='brann'?'alpha':'peto_'+id,hands:'guantes_'+id,legs:'pantalon_'+id,feet:'botas_'+id}
}
export const classes={
 Guerrero:['espada_peregrino','brann','escudo_cometa'],Arquero:['arco_brann','cazador',null],Mago:['vara_cristal','antiguo',null]
}
export const label=id=>items[id]?.name||ARMOR[id]?.name||'Sin pieza'
export function weapon(p,id){
 const stats=items[id]
 if(!stats)throw Error(id)
 p.id=id
 p.weapon=stock.Arcos.includes(id)?'bow':stock.Lanzas.includes(id)?'spear':'machete'
 p.magic=stock.Bastones.includes(id)
 p.ranged=p.magic||p.weapon==='bow'
 p.bladeId=p.weapon==='machete'?id:null
 p.bowId=p.weapon==='bow'?id:null
 p.spearId=p.weapon==='spear'?id:null
 p.weapons=[p.weapon]
 p.damage= id==='aguja_alba'?78: Math.round(20+stats.tier*4+(stats.stats?.dmg||22)*.21)
 p.reach=p.ranged?10:p.spearId?3.18:stock.Dagas.includes(id)?1.96:2.55
 p.atk=null;p.draw=0;p.cool=0
}
export function equipClass(p,role){
 const [id,gear,shield]=classes[role]
 p.role=role;p.shieldId=shield;p.armor=suit(gear)
 weapon(p,id)
}
export async function human(main=true){
 await loadActors()
 const obj=buildActor('player',{main07:main,makeWeapon}),u=obj.userData
 obj.scale.set(1.16,.913,1.14)
 u.head.scale.multiplyScalar(1.24)
 u.bag.scale.multiplyScalar(.784)
 inlay07(u.bag)
 const hand=new V(),arrow=makeArrow(.91),cache=new Map()
 function item(k,o){
  const key=k+Object.values(o)[0]
  if(!cache.has(key)){
   const piece=makeWeapon(k,o)
   if(k==='machete'||k==='spear')piece.scale.set(1.28,1.19,1.04)
   cache.set(key,piece)
  }
  return cache.get(key)
 }
 let previous,shield
 function pose(p,t,camera){
  if(p.id!==previous){
   if(p.bladeId){
    const piece=item('machete',{bladeId:p.id})
    // El adaptador original añade dos puntos de estela en cada montaje.
    for(const node of piece.children.slice(1))if(node.userData.trail08)piece.remove(node)
    setCharacterBlade(obj,item,p.bladeId)
    for(const node of Object.values(u.weapons.machete.userData.trail))node.userData.trail08=true
   }
   if(p.bowId){
     const inner=setCharacterBow(obj,item,p.bowId)
     inner.userData.bowGroup.add(arrow)
   }
   if(p.spearId){const outer=u.weapons.spear;outer.clear();outer.add(item('spear',{spearId:p.id}))}
   previous=p.id
  }
  if(shield!==p.shieldId){shield=p.shieldId;setCharacterShield(obj,item,shield)}
  obj.position.set(p.x,p.y,p.z);obj.rotation.y=p.angle
  p.dir=p.body=PI/2-p.angle
  p.hasBackpack=main&&!p.armor.torso&&!p.shieldId&&!p.bowId
  p.running=p.speedNow>3.1;p.moving=p.speedNow>.01;p.stance=!!(p.guard||p.atk||p.draw)
  const action=p.atk
  if(p.bowId)p.atk=null
  animateActor(obj,p,t)
  p.atk=action
  u.gaze07?.(camera)
  if(p.bowId){
    obj.updateMatrixWorld(true)
    u.armR.hand.localToWorld(hand.set(0,-.085,.015))
    const pos=bowDraw(u.weapons.bow.userData.inner,p.draw||0,hand)
    arrow.visible=p.draw>.04
    if(pos)arrow.position.copy(pos)
  }
 }
 return {obj,pose}
}
// La viuda de los nichos. Velo abierto abajo, máscara triangular y seis costillas colgantes.
function mourner(mat){
 const k=new Batch(),obj=new T.Group()
 for(let j=0;j<20;j++){
  const a=j*PI/10,c=[.18,.24,.31],pt=(u,v,r)=>[Math.cos(u)*r,v,Math.sin(u)*r]
  for(const [h,y,r,d] of [[.28+.18*Math.cos(8*a),1.34,.53,.27],[1.34,1.62,.27,.39],[1.62,2.1,.39,.29],[2.1,2.41,.29,.02]]){
    k.quad(pt(a,h,r),pt(a+.327,h,r),pt(a+.28,y,d),pt(a-.047,y,d),j%2?c:[.115,.18,.21],3)
  }
 }
 for(const s of [-1,1]){
  const face=[.84,.77,.57]
  k.quad([0,1.59,.45],[.22*s,1.87,.31],[.24*s,2.16,.32],[0,2.19,.47],face,3)
  k.beam([s*.06,1.94,.472],[s*.17,1.985,.39],.035,.007,[.34,.98,1],4)
  for(let i=0;i<3;i++){
    const a=[s*.28,1.67,.02],b=[s*(.55+i*.1),1.07+i*.21,.19]
    k.beam(a,b,.083,.051,face);k.beam(b,[s*.46,.94+i*.19,.68],.05,.001,face)
  }
 }
 const shroud=k.mesh(mat)
 obj.add(shroud)
 return {obj,tick(t,m){shroud.position.y=.12*Math.sin(t*2.7);shroud.rotation.x=m===3?.24:.045*Math.cos(t*2)}}
}
export async function enemyView(type,mat){
 if(type==='forajido')return human(false)
 if(type==='viuda')return mourner(mat)
 if(type==='alacrán'){const a=scorpion(0);a.obj.scale.setScalar(.79);return a}
 if(type==='nhal'||type==='urd'){
   const a=await guardian(type==='urd'?2:0,false)
   a.obj.scale.setScalar(type==='urd'?.78:.51)
   return a
 }
 const a=await wild05(type),flash=new T.Color()
 return {obj:a.obj,update:a.update,flash,dispose:a.dispose}
}

