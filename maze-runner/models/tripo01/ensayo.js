import * as T from '../../vendor/three.module.js';
import {GLTFLoader} from '../../vendor/GLTFLoader.js';
import {articular} from './rig.js';
const $=q=>document.querySelector(q), canvas=$('canvas'), msg=$('p');
const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,1,.03,15);
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
scene.add(new T.HemisphereLight(0xfffaff,0x8997af,1.7));
for(const [x,y,z,c,p] of [[2,3,3,0xffe6c6,2.4],[-2,1,-2,0xa7ddff,3],[-1,0,2,0xe3edff,.75]]){
  const light=new T.DirectionalLight(c,p);light.position.set(x,y,z);scene.add(light);
}
const stage=new T.Group();scene.add(stage);
const base=new T.Mesh(new T.CylinderGeometry(.405,.414,.022,80),new T.MeshStandardMaterial({color:0x263344}));
base.position.y=-.018;scene.add(base);
const rim=new T.Mesh(new T.TorusGeometry(.383,.0018,6,96),new T.MeshBasicMaterial({color:0xd9ad71}));
rim.rotation.x=Math.PI/2;rim.position.y=-.006;scene.add(rim);
let zoom=1;
function resize(){
  camera.aspect=innerWidth/innerHeight;
  camera.position.set(0,.60,Math.max(innerHeight<541?2.16:2.55,1.25/camera.aspect)*zoom);
  camera.lookAt(0,innerHeight<541?.49:.421,0);
  camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);
}
resize();window.onresize=resize;
let start;
canvas.onpointerdown=e=>{start=[e.clientX,e.clientY,stage.rotation.y,zoom];canvas.setPointerCapture(e.pointerId)};
canvas.onlostpointercapture=()=>start=null;
canvas.onpointermove=e=>{if(start){stage.rotation.y=start[2]+(e.clientX-start[0])*.012;zoom=T.MathUtils.clamp(start[3]+(e.clientY-start[1])*.003,.48,1.45);resize()}};
const loader=new GLTFLoader(), cache=new Map();
function load(name){
  if(!cache.has(name))cache.set(name,loader.loadAsync(name+'.glb').then(g=>g.scene.children[0]).catch(e=>{cache.delete(name);throw e}));
  return cache.get(name);
}
let actor,id='Mateo',armor=false,armed=true,speed=0,attack=-1000,version=0;
function buttons(){
  for(const b of document.querySelectorAll('button')){
    const selected=b.dataset.id===id || +b.dataset.speed===speed || (b.id==='armor'&&armor) || (b.id==='blade'&&armed);
    if(b.id!=='strike')b.setAttribute('aria-pressed',String(selected));
  }
  if(actor)actor.grip.visible=armed;
}
async function show(){
  const key=++version,name=armor?'Marea':id;
  buttons(); msg.textContent='Cargando '+name+'…';
  try {
    const [body,sword]=await Promise.all([load(name),load('Fragua')]);
    if(key!==version)return;
    const updated=articular(body,name,sword);
    if(actor){stage.remove(actor.body);actor.body.skeleton.dispose();actor.body.geometry.dispose()}
    actor=updated;stage.add(actor.body);buttons();
    $('h1').textContent=id+(armor?' · Marea':'');
    msg.textContent='Desliza para girar o acerca moviendo hacia arriba';
  }catch(e){if(key===version)msg.textContent='Error de carga. Vuelve a elegir el personaje.';console.error(e)}
}
for(const b of document.querySelectorAll('[data-id]'))b.onclick=()=>{id=b.dataset.id;armor=false;show()};
for(const b of document.querySelectorAll('[data-speed]'))b.onclick=()=>{speed=+b.dataset.speed;buttons()};
$('#armor').onclick=()=>{armor=!armor;show()};
$('#blade').onclick=()=>{armed=!armed;buttons()};
$('#strike').onclick=()=>{attack=performance.now();armed=true;buttons()};
let last=performance.now(),frames=0;
function draw(now){
  if(actor)actor.pose(now/1000,speed,T.MathUtils.clamp((now-attack)/720,0,1));
  renderer.render(scene,camera);frames++;
  if(now-last>1000){$('aside').textContent=Math.round(frames*1000/(now-last))+' FPS';frames=0;last=now}
  requestAnimationFrame(draw);
}
show();requestAnimationFrame(draw);
