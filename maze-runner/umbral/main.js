import {MeshoptDecoder} from 'meshoptimizer'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
async function boot(){
const $=id=>document.getElementById(id)
const r=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
document.body.appendChild(r.domElement)
const scene=new T.Scene(),cam=new T.PerspectiveCamera(39.6,2,.05,95)
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.14
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
function size(){cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1?75:39.6;cam.updateProjectionMatrix();r.setPixelRatio(Math.min(1.5,1200/innerWidth,900/innerHeight));r.setSize(innerWidth,innerHeight)}
onresize=size;size()
const data=await fetch('./sector.glb').then(r=>{if(!r.ok)throw Error('Falta el sector');return r.arrayBuffer()})
const world=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data,'')).scene
scene.add(world)
const hero=new T.Group();scene.add(hero)
for(const m of [...world.children]){
 if(/^(Mateo|Bag|Farol)/.test(m.name))hero.add(m)
 if(m.isMesh){m.castShadow=!/^(Mateo|Bag|Farol)/.test(m.name)&&!/Ascuas|Agua/.test(m.name);m.receiveShadow=true;if(m.name.includes('hoja'))m.material.side=T.DoubleSide}
}
const sky=new T.HemisphereLight(0xfffaff,0x927c65,1.5),sun=new T.DirectionalLight(0xffdb9c,3.8)
scene.add(sky,sun,sun.target)
sun.position.set(-20,36,-9);sun.target.position.set(0,0,-26);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:.1,far:90});sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.027;sun.shadow.bias=-.00015
scene.background=new T.Color();scene.fog=new T.FogExp2(0xffe6c6,.035)
function light(x,y,z,c,p,reach){let a=new T.PointLight(c,p,reach);a.position.set(x,y,z);scene.add(a);return a}
const lamps=[light(-3,.85,-2,0xff842a,15,6),...[-1,1].map(x=>light(x*2.65,2.85,-49,0xff832a,34,8))]
light(0,4,-51,0x86baff,88,10)
if(world.getObjectByName('ruina_Luna'))light(0,4,-54,0x308bff,155,9)
const torch=light(-.46,1,3.6,0xffb351,3,3);hero.add(torch)
const flames=[]
function glow(x,y,z,w,h,color,alpha,fire=false){
 const c=document.createElement('canvas');c.width=128;c.height=256
 const g=c.getContext('2d')
 g.scale(1,2)
 const grad=g.createRadialGradient(64,64,0,64,64,64)
 for(const [p,a] of [[0,1],[.22,.62],[.5,.18],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+a+')')
 g.fillStyle=grad;g.fillRect(0,0,128,128)
 const mat=new T.SpriteMaterial({map:new T.CanvasTexture(c),color,transparent:true,opacity:alpha,depthWrite:false,blending:T.AdditiveBlending,fog:false})
 const spr=new T.Sprite(mat);spr.position.set(x,y,z);spr.scale.set(w,h,1);scene.add(spr)
 if(fire)flames.push({spr,h,x,y,phase:flames.length*1.78})
}
for(const [x,y,z] of [[-3,.29,-2],[-2.65,2.32,-49],[2.65,2.32,-49]]){
 glow(x,y+.28,z,2.2,2,0xff7214,.48)
 for(let j=0;j<14;j++){
  const a=j*2.4,b=.07+j*.012
  glow(x+Math.cos(a)*b,y+.12,z+Math.sin(a)*b,.23,.49+.48*Math.sin(j+1)**2,j%3?0xff6506:0xffe98a,.92,true)
 }
}
for(const k of [-1,1]){
 const l=light(0,2,0,0xffb042,6,4)
 for(const y of [21,31])glow(k*2.15,1.77,-y+.29,1.52,1.45,0xffac41,.57)
 l.userData.side=k
}
function animate(t,d){
 for(const a of flames){
  const u=Math.sin(t*7+a.phase),v=Math.sin(t*13+a.phase)
  a.spr.scale.y=a.h*(1+.31*u+.13*v)
  a.spr.position.setX(a.x+.04*v);a.spr.position.y=a.y+u*.06
  a.spr.material.rotation=.18*v
 }
 for(const l of scene.children)if(l.userData.side)l.position.set(1.94*l.userData.side,1.85,d<26?-20.7:-30.7)
}

let d=-3,dx=0,dy=0,walk=false,pressed=0,drag=null,done=0,at=0
const stops=[-3,19,45],titles=['El campamento','Avenida de los Colosos','El paso del Verdugo']
function jump(i){d=stops[i];walk=false;dx=dy=0;pressed=0}
document.querySelectorAll('nav button').forEach((a,i)=>a.onclick=()=>jump(i))
function act(){if(done===3){done=0;jump(0)}else if(Math.abs(d-stops[done])<3)done++}
$('use').onclick=act
for(let [id,v] of [['back',-1],['go',1]]){let a=$(id);a.onpointerdown=e=>{a.setPointerCapture(e.pointerId);pressed=v};a.onlostpointercapture=()=>pressed=0}
onkeydown=e=>{if(e.repeat)return;if('123'.includes(e.key))jump(+e.key-1);if(['w','ArrowUp'].includes(e.key))pressed=1;if(['s','ArrowDown'].includes(e.key))pressed=-1;if(e.key==='e')act()}
onkeyup=()=>pressed=0;onblur=()=>pressed=0
r.domElement.onpointerdown=e=>{drag=[e.clientX,e.clientY];r.domElement.setPointerCapture(e.pointerId)}
r.domElement.onlostpointercapture=()=>drag=null
r.domElement.onpointermove=e=>{if(drag){dx-=(e.clientX-drag[0])*.005;dy=T.MathUtils.clamp(dy-(e.clientY-drag[1])*.005,-1.2,1.2);drag=[e.clientX,e.clientY]}}
let last=performance.now()
function frame(now){
 let dt=Math.min(.12,(now-last)/1000);last=now
 if(pressed){walk=true;d=T.MathUtils.clamp(d+pressed*dt*5,-6,50)}
 at=d<12?0:d<36?1:2
 animate(now*.001,d);hero.visible=!walk;hero.position.z=-d-3
 const n=T.MathUtils.smoothstep(d,32,43)
 sky.intensity=1.13-.84*n;sun.intensity=5.65-4.9*n
 sun.color.set(0xffdfb8).lerp(new T.Color(0x689fff),n)
 scene.background.set(0xcfe8ff).lerp(new T.Color(0x091634),n)
 scene.fog.color.set(0xc8d7e3).lerp(new T.Color(0x10233e),n)
 scene.fog.density=.018+.021*n
 lamps.forEach((a,i)=>a.intensity=(i?56:24)+2*Math.sin(now*.012+i))
 if(walk)cam.position.set(0,1.68,-d);else cam.position.set(1.14,2.12,4.25-d)
 cam.lookAt(walk?0:.18,walk?1.68:at===1?2.68:1.99,-d-6);cam.rotateOnWorldAxis(new T.Vector3(0,1,0),dx);cam.rotateX(dy)
 $('area').textContent=titles[at]
 const near=done<3&&Math.abs(d-stops[done])<3
 $('task').textContent=done===3?'3 / 3  ·  El paso queda sellado':done+' / 3  ·  '+(near?'Activa el sello':(d<stops[done]?'Avanza ':'Retrocede ')+Math.round(Math.abs(d-stops[done]))+' m')
 $('use').hidden=!near&&done<3;$('use').textContent=done===3?'Reiniciar':'◇  Activar sello'
 r.render(scene,cam);r.shadowMap.autoUpdate=false
 $('msg').hidden=true;window.statusDemo=[at,done,d];requestAnimationFrame(frame)
}
frame(last)
}
boot().catch(e=>{console.error(e);document.getElementById('msg').textContent='Vuelve a abrir la prueba en Chrome con WebGL 2. '+e.message})
