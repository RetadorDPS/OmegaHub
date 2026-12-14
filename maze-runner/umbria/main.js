import * as T from '../vendor/three.module.js'
import {build} from './obra.js'
import {human,enemyView,equipClass,weapon} from './actors.js'
import {game,dist,turn} from './game.js'
import {ground,clamp} from './plan.js'
import {ui,tone} from './ui.js'

const {sin,cos,PI}=Math
const intro=document.querySelector('#intro'),hud=document.querySelector('#hud')
const qa=new URLSearchParams(location.search).has('qa08')
async function start(){
 const r=new T.WebGLRenderer({canvas:document.querySelector('#world'),antialias:true,alpha:false})
 const s=new T.Scene(),c=new T.PerspectiveCamera(43,innerWidth/innerHeight,.065,60)
 let profileIndex=1,hz=30,range=18
 function resize(){
  c.aspect=innerWidth/innerHeight;c.fov=c.aspect<.86?52:43;c.updateProjectionMatrix()
  r.setPixelRatio(Math.min(devicePixelRatio,[1.15,1.65,2.1][profileIndex]))
  r.setSize(innerWidth,innerHeight)
 }
 function profile(next){
  if(next)profileIndex=(profileIndex+1)%3
  hz=profileIndex===2?60:30;range=[16,19,22][profileIndex]
  resize();return ['Ahorro · 30','Equilibrado · 30','Alto · 60'][profileIndex]
 }
 addEventListener('resize',resize)
 const [b,v]=await Promise.all([build(s),human()])
 const g=game(tone,()=>panel.toggle()),{p,enemies,input}=g
 const panel=ui(g,b.env,profile)
 const light=new T.PointLight(0xffaf68,7,6),sun=new T.DirectionalLight(0xffce96,1.2)
 sun.position.set(-2,4,-3)
 s.add(v.obj,light,sun,new T.HemisphereLight(0xcfdbee,0x855b41,.85))
 const reticle=new T.RingGeometry(.939,1,55),disc=new T.CircleGeometry(1,48)
 function overlay(geo,color,opacity){
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,opacity,color,depthWrite:false,side:T.DoubleSide}))
  m.rotation.x=-PI/2;m.visible=false;s.add(m);return m
 }
 for(const e of enemies){
  e.ring=overlay(reticle,0xff842f,.92);e.disc=overlay(disc,0xb63411,.29)
  if(e.type==='forajido'){weapon(e,'hacha_barbada');e.armor={head:'casco_hueso',torso:'peto_cazador'}}
 }
 const fx=new T.Mesh(new T.RingGeometry(.89,1,32,1,-1.15,2.3),new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false}))
 const ray=new T.Mesh(new T.CylinderGeometry(.036,.012,1,6),fx.material)
 s.add(fx,ray)
 // Solo se solicita el GLB al aproximarse a su sala. Las siete vistas tienen un único dueño hasta salir.
 function load(e){
  if(!e.pending)e.pending=enemyView(e.type,b.env.mat).then(view=>{
   e.v=view;view.obj.visible=false;s.add(view.obj)
  }).catch(err=>{console.error(err);intro.hidden=false;intro.lastElementChild.textContent='Error de carga · Toca para reintentar';intro.onclick=()=>location.reload();throw err})
  return e.pending
 }
 function actor(e,t,dt){
  const d=dist(e,p),dead=e.hp<=0?clamp((t-e.death)/.74):0
  if(d<18&&(e.type!=='urd'||p.gate))load(e)
  e.ring.visible=e.disc.visible=false
  if(!e.v)return
  const {obj,pose,update,tick,flash}=e.v
  obj.visible=d<Math.min(range-1,14)&&dead<1&&g.sees(p,e)
  if(!obj.visible)return
  const w=e.warn,k=w?clamp(1-(w.end-t)/w.wind):0
  if(w){
   e.ring.visible=e.disc.visible=true
   e.ring.position.set(w.x,ground(w.x,w.z)+.037,w.z);e.disc.position.copy(e.ring.position)
   e.ring.scale.setScalar(w.size);e.disc.scale.setScalar(w.size*k)
   e.disc.material.opacity=w.hit?.54:.09+.27*k
  }
  if(pose)pose(e,t,c)
  else{
   obj.position.set(e.x,e.y,e.z);obj.rotation.y=e.angle
   if(update){
    flash.setRGB(e.hitT*.79,e.hitT*.26,0)
    update(e,t,e.speedNow*dt,w&&!w.hit?k:0,w?.hit?1:0,dead,flash,d,dt)
    obj.position.y+=e.y
   }else{
    tick(t,w?3:e.speedNow?2:0,w?{phase:w.hit?'strike':'wind',progress:w.hit?(t-w.end)/.37:k}:null)
    obj.rotation.x=e.hitT*.5
   }
  }
  if(dead){obj.position.y-=dead**2*1.4;if(!update)obj.rotation.x=-dead*1.45}
 }
 let yaw=input.yaw,x=p.x,z=p.z,y=0,zoom=1,remaining=qa?0:1.75
 function draw(dt=1/60,snap=false){
  const k=snap||Math.hypot(p.x-x,p.z-z)>4?1:1-Math.exp(-dt*15)
  yaw=turn(yaw,input.yaw,k);x+=(p.x-x)*k;z+=(p.z-z)*k
  y+=(ground(p.x,p.z)+.46*(p.y-ground(p.x,p.z))-y)*k
  zoom+=(input.zoom-zoom)*k
  const u=(remaining/1.75)**2
  const dist=(10.6+u*5.7)*zoom,a=.61+.42*u
  const dx=sin(yaw),dz=cos(yaw),ahead=2.58*zoom
  c.position.set(x+dx*dist*cos(a),y+dist*sin(a),z+dz*dist*cos(a))
  c.lookAt(x-dx*ahead,y+.18,z-dz*ahead)
  b.update(p,g.t,yaw,range,dt)
  light.position.copy(b.env.u.torch.value);light.intensity=8*b.env.u.flick.value
  v.pose(p,g.t,c)
  for(const e of enemies)actor(e,g.t,dt)
  fx.visible=ray.visible=false
  const f=g.fx
  if(f&&g.t-f.t<.22){
   const l=(g.t-f.t)/.22
   fx.material.color.setHex(f.magic?0x68efff:f.skill?0xffbe5a:0xffe6b2)
   fx.material.opacity=.84*(1-l)
   if(f.shot){
    ray.visible=true;ray.position.set(f.x+sin(f.angle)*l*f.len,f.y,f.z+cos(f.angle)*l*f.len)
    ray.rotation.set(PI/2,f.angle,0,'YXZ');ray.scale.set(1,f.len*.25,1)
   }else{
    fx.visible=true;fx.position.set(f.x,f.y-l*.31,f.z)
    fx.rotation.set(-PI/2,f.angle-PI/2,.67-l,'YXZ')
    fx.scale.setScalar(Math.min(f.len,2.3)*(.72+.28*l))
   }
  }
  panel.update();r.render(s,c)
 }
 function advance(seconds){
  for(let n=Math.ceil(seconds*60),i=0;i<n;i++)g.step(seconds/n)
  draw(seconds)
 }
 function ready(){remaining=0;intro.hidden=true;hud.hidden=false}
 intro.lastElementChild.textContent='Toca para omitir';intro.onclick=ready
 draw(.01,true)
 if(qa){
  ready()
  window.lab={p,r,s,c,g,b,v,load,draw,advance,weapon,equipClass,
   async at(x,z,yaw=0,scale=1){
    Object.assign(p,{x,z,y:ground(x,z),angle:yaw+PI})
    Object.assign(input,{yaw,zoom:scale})
    await Promise.all(enemies.filter(e=>dist(p,e)<15).map(load));draw(.016,true)
   }}
  return
 }
 let last=performance.now()
 function loop(now){
  requestAnimationFrame(loop)
  if(document.hidden||panel.kit.open){last=now;return}
  if(now-last<1000/hz-.9)return
  const dt=Math.min(.12,(now-last)*.001)
  last=now
  if(remaining>0){
   remaining=Math.max(0,remaining-dt)
   if(!remaining)ready()
   draw(dt)
  }else advance(dt)
 }
 requestAnimationFrame(loop)
}
start().catch(e=>{console.error(e);intro.lastElementChild.innerHTML='<a href="index.html">No se pudo abrir Umbría · Volver al menú</a>'})

