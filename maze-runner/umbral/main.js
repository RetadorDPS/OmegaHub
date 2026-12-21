import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {MeshoptDecoder} from 'meshoptimizer'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
async function boot(){
const $=id=>document.getElementById(id)
const r=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
document.body.appendChild(r.domElement)
const scene=new T.Scene(),cam=new T.PerspectiveCamera(53,2,.05,95)
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.14
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
function size(){cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1?75:53;cam.updateProjectionMatrix();r.setPixelRatio(Math.min(1.35,1200/innerWidth,900/innerHeight));r.setSize(innerWidth,innerHeight)}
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
sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.027;sun.shadow.bias=-.00015
scene.background=new T.Color();scene.fog=new T.FogExp2(0xffe6c6,.035)
function light(x,y,z,c,p,reach){let a=new T.PointLight(c,p,reach);a.position.set(x,y,z);scene.add(a);return a}
const lamps=[light(-3,.85,-2,0xff842a,15,6),...[-1,1].map(x=>light(x*2.65,2.85,-49,0xff832a,34,8))]
light(0,4,-51,0x86baff,88,10)
if(world.getObjectByName('ruina_Luna'))light(0,4,-54,0x308bff,155,9)
const torch=light(0,2,0,0xffdcaf,8,4)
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

hero.visible=false
const V=T.Vector3,pi=Math.PI,clamp=T.MathUtils.clamp,sm=T.MathUtils.smoothstep
const loader=new GLTFLoader()
const armor=(await loader.loadAsync('./armadura-acero.glb')).scene.children[0]
const weapon=world.getObjectByName('Blade')
function meshOf(obj,h,turn=0){
 const g=obj.geometry.clone(),a=g.attributes.position
 const v=new V(),ar=new Float32Array(a.count*3)
 for(let i=0;i<a.count;i++)v.fromBufferAttribute(a,i).multiply(obj.scale).applyAxisAngle(new V(0,1,0),turn).toArray(ar,3*i)
 g.setAttribute('position',new T.BufferAttribute(ar,3))
 g.deleteAttribute('normal');g.deleteAttribute('tangent')
 g.computeBoundingBox();const k=h/(g.boundingBox.max.y-g.boundingBox.min.y)
 g.center();g.scale(k,k,k);g.translate(0,h/2,0);g.computeVertexNormals()
 obj.visible=false
 return g
}
function fighter(src,h,boss){
 const root=new T.Group();scene.add(root)
 const geo=meshOf(src,h,boss?0:-pi/2),mat=src.material.clone()
 const skin=new T.SkinnedMesh(geo,mat),bones=[],arms=[],legs=[],knees=[],elbows=[]
 root.add(skin);skin.frustumCulled=false;skin.receiveShadow=true
 function bone(parent,x,y,z){const b=new T.Bone();b.position.set(x*h,y*h,z*h);parent.add(b);bones.push(b);return b}
 const core=bone(skin,0,0,0),chest=bone(core,0,.49,0)
 for(const s of [-1,1]){
  const leg=bone(core,s*.087,.44,0),arm=bone(chest,s*(boss?.295:.129),.28,0)
  legs.push(leg);arms.push(arm);knees.push(bone(leg,0,-.21,0));elbows.push(bone(arm,s*(boss?.09:.052),-.165,0))
 }
 const indices=[],weights=[],p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const xx=p.getX(i)/h,x=Math.abs(xx),y=p.getY(i)/h,j=xx<0?0:1
  const arm=sm(x,boss?.27:.105,boss?.368:.165)*sm(y,boss?.14:.38,boss?.39:.49)*(1-sm(y,.78,.9))
  const leg=(1-arm)*(1-sm(y,.36,.51)),torso=(1-arm-leg)*sm(y,.41,.62)
  const w=arm>leg?arm:leg,f=arm>leg?1-sm(y,.556,.66):1-sm(y,.18,.29)
  indices.push(0,1,bones.indexOf(arm>leg?arms[j]:legs[j]),bones.indexOf(arm>leg?elbows[j]:knees[j]))
  weights.push(1-w-torso,torso,w*(1-f),w*f)
 }
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 skin.bind(new T.Skeleton(bones))
 const blade=new T.Mesh(meshOf(weapon,boss?2.54:1.28),weapon.material)
 blade.geometry.translate(0,-(boss?2.11:1.06),0)
 const grip=new T.Group();elbows[0].add(grip);grip.position.set(-.034*h,-.124*h,.015*h);grip.add(blade)
 const cn=document.createElement("canvas");cn.width=cn.height=64
 const ctx=cn.getContext("2d"),grad=ctx.createRadialGradient(32,32,1,32,32,32)
 grad.addColorStop(0,"#000");grad.addColorStop(1,"transparent");ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
 const shadow=new T.Mesh(new T.CircleGeometry(h*.29,32),new T.MeshBasicMaterial({map:new T.CanvasTexture(cn),color:0x100b08,transparent:true,opacity:.75,depthWrite:false}))
 shadow.rotation.x=-pi/2;shadow.position.y=.021;root.add(shadow)
 return {root,pos:root.position,arms,legs,elbows,knees,chest,core,grip,mat,phase:0,h,boss,hit:0}
}
const player=fighter(armor,1.9,false),foe=fighter(world.getObjectByName('Guardian'),3.7,true)
function pose(a,speed,swing,dodge,t){
 a.phase+=speed*(a.boss?6:11)
 const step=Math.sin(a.phase)*speed
 a.core.position.y=(.015*Math.abs(step)+.004*Math.sin(2.4*t)-dodge*.12)*a.h
 a.chest.rotation.set(.05*speed+.34*dodge+.22*a.hit,.31*swing,.018*Math.sin(t*2))
 for(let i=0;i<2;i++){
  const s=i?1:-1
  a.legs[i].rotation.x=step*s*.46-.4*dodge
  a.knees[i].rotation.x=.64*Math.max(0,-s*Math.cos(a.phase))*speed+.86*dodge
  a.arms[i].rotation.x=-step*s*.28-(i?.08:.36)-(i?.15:1.42)*swing
  a.elbows[i].rotation.x=-.14-(i?0:.31+.39*swing)
 }
 a.grip.rotation.x=-.87-.65*swing
 a.grip.rotation.z=-.42+.34*swing
 a.mat.emissive.setRGB(.29*a.hit,.035*a.hit,.009*a.hit)
}
world.getObjectByName('ruina_Agua').visible=false
const water=new Reflector(new T.PlaneGeometry(4.16,22.5),{textureWidth:448,textureHeight:256,clipBias:.002,color:0x558887})
water.position.set(0,.067,-23.5);water.rotation.x=-pi/2
const wm=water.material;wm.uniforms.clock={value:0}
wm.fragmentShader='uniform float clock;\n'+wm.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );',`
float x=abs(vUv.x);vec2 q=vUv.xy/vUv.w;
vec2 wave=vec2(sin(q.y*180.+clock*2.)+sin(q.x*92.+q.y*264.-clock),cos(q.x*76.+q.y*345.+clock*1.6)+sin(q.y*90.-clock));
vec4 base=texture2D(tDiffuse,q+.0027*wave);
base.rgb=base.rgb*.62+vec3(.014,.105,.115)+vec3(.19,.28,.3)*pow(max(0.,wave.y*.5),9.);`)
water.geometry.clearGroups()
const wg=water.geometry,uv=wg.attributes.uv
const left=new T.PlaneGeometry(.76,22.5).translate(-1.69,0,0),right=new T.PlaneGeometry(.76,22.5).translate(1.69,0,0)
for(const key of ['position','normal','uv'])wg.setAttribute(key,new T.BufferAttribute(new Float32Array([...left.attributes[key].array,...right.attributes[key].array]),left.attributes[key].itemSize))
wg.setIndex([...left.index.array,...Array.from(right.index.array,i=>i+4)])
scene.add(water)
const ring=new T.Mesh(new T.RingGeometry(.965,1,80),new T.MeshBasicMaterial({color:0xff4924,transparent:true,opacity:.8,side:T.DoubleSide}));ring.rotation.x=-pi/2;scene.add(ring)
const slash=new T.Mesh(new T.RingGeometry(1.37,1.46,42,1,.25,2.52),new T.MeshBasicMaterial({color:0xffde96,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending}));player.root.add(slash);slash.position.y=1.1;slash.rotation.x=1.34
const pad=$('pad'),stick=$('stick'),keys=new Set(),joy=new T.Vector2(),P=player.pos,B=foe.pos
let engaged=false,hp,sp,bh,yaw,pitch,attack,roll,mode,timer,paused,clock=0,drag,pointer,last=performance.now(),dir=new V(),evade=new V(),notice=0,audio
function sound(f,l){
 if(!audio)return
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.type='triangle';o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(f*.18,t+l);g.gain.value=.18;g.gain.exponentialRampToValueAtTime(.001,t+l);o.connect(g);g.connect(audio.destination);o.start();o.stop(t+l)
}
function release(){joy.set(0,0);stick.style.transform='';keys.clear();pointer=drag=null}
function reset(d){
 release();engaged=false;hp=sp=100;bh=180;attack=roll=0;mode='hunt';timer=.7;paused=false;yaw=0;pitch=.24;notice=0
 P.set(0,0,-d);B.set(0,0,-52);player.root.rotation.y=pi;foe.root.rotation.y=0;foe.root.visible=true;player.hit=foe.hit=0
 $('result').hidden=true;$('msg').hidden=true
}
function menu(title){paused=true;release();$('title').textContent=title;$('resume').hidden=hp<=0||bh<=0;$('result').hidden=false}
$('resume').onclick=()=>{paused=false;$('result').hidden=true}
$('zones').onclick=()=>menu('Elige dónde empezar')
$('camp').onclick=()=>reset(-3);$('river').onclick=()=>reset(17);$('fight').onclick=()=>reset(44)
$('full').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else return document.exitFullscreen();await screen.orientation.lock('landscape')}catch{}}
function steer(e){
 if(pointer!==e.pointerId)return
 const b=pad.getBoundingClientRect()
 joy.set((e.clientX-b.left-b.width/2)/(b.width*.34),(e.clientY-b.top-b.height/2)/(b.height*.34)).clampLength(0,1)
 stick.style.transform='translate('+joy.x*78+'%,'+joy.y*78+'%)'
}
pad.onpointerdown=e=>{pointer=e.pointerId;pad.setPointerCapture(pointer);steer(e)}
pad.onpointermove=steer;pad.onlostpointercapture=()=>{joy.set(0,0);pointer=null;stick.style.transform=''}
r.domElement.onpointerdown=e=>{drag=[e.pointerId,e.clientX,e.clientY];r.domElement.setPointerCapture(e.pointerId)}
r.domElement.onpointermove=e=>{if(drag&&drag[0]===e.pointerId){yaw-=(e.clientX-drag[1])*.007;pitch=clamp(pitch+(e.clientY-drag[2])*.005,-.05,.82);drag=[e.pointerId,e.clientX,e.clientY]}}
r.domElement.onlostpointercapture=()=>drag=null
function strike(){engaged=true;if(paused||roll>0||attack>0||sp<13)return;attack=.52;sp-=13;sound(350,.22)}
function dodge(){engaged=true;if(paused||sp<22||roll>0)return;roll=.42;sp-=22;evade.copy(dir);if(evade.lengthSq()<.01)evade.set(Math.sin(yaw),0,Math.cos(yaw));evade.normalize();sound(180,.18)}
$('attack').onpointerdown=strike;$('roll').onpointerdown=dodge
onpointerdown=()=>{if(!audio&&window.AudioContext)audio=new AudioContext()}
onkeydown=e=>{keys.add(e.code);if(e.repeat)return;if(e.code==='Space')strike();if(e.code==='ShiftLeft')dodge();if(e.code==='Escape')menu('Pausa')}
onkeyup=e=>keys.delete(e.code)
onblur=release
function corridor(d){
 if(d<9)return 2.45
 if(d<14||Math.abs(d-36)<2.1)return 1.28
 if(d<34)return Math.abs(d-28)<3.7?1.77:Math.abs(d-21)<1||Math.abs(d-31)<1?1.2:2.55
 return Math.abs(d-49)<1?1.88:2.5
}
function constrain(p){p.z=clamp(p.z,-54,6);const w=corridor(-p.z);p.x=clamp(p.x,-w,w);if(p.distanceTo(new V(-3,0,-2))<.94)p.x=-2.04; if(p.z<-12.1&&p.z>-34.95)p.x=clamp(p.x,-1.12,1.12)}
function face(a,b){a.rotation.y=Math.atan2(b.x-a.position.x,b.z-a.position.z)}
function step(dt){
 clock+=dt;const D=P.distanceTo(B),near=D<3.45
 const key=k=>Number(keys.has('Key'+k))
 dir.set(joy.x+key('D')-key('A'),0,joy.y+key('S')-key('W')).clampLength(0,1).applyAxisAngle(new V(0,1,0),yaw)
 const running=dir.length()
 if(running>.05)player.root.rotation.y=Math.atan2(dir.x,dir.z)
 if((attack>0||roll>0)&&near)face(player.root,B)
 P.addScaledVector(roll>0?evade:dir,dt*(roll>0?6.6:attack>0?1.5:4.7))
 if(attack>.28&&attack-dt<=.28&&P.distanceTo(B)<3.05){bh=Math.max(0,bh-20);foe.hit=1;sound(112,.3)}
 attack=Math.max(0,attack-dt);roll=Math.max(0,roll-dt)
 if(!roll&&!attack)sp=Math.min(100,sp+dt*28)
 let chase=0
 timer-=dt
 if(running>.05)engaged=true; if(engaged&&-P.z>37&&bh>0){
  if(mode==='hunt'){
   face(foe.root,P)
   if(D>2.42){B.addScaledVector(new V().subVectors(P,B).normalize(),dt*1.83);chase=1}
   else if(timer<=0){mode='wind';timer=1.03;sound(90,.58)}
  }else if(mode==='wind'&&timer<=0){
   if(P.distanceTo(B)<3.6&&roll<=0){hp=Math.max(0,hp-26);player.hit=1;sound(78,.42)}
   mode='slam';timer=.37
  }else if(mode==='slam'&&timer<=0){mode='hunt';timer=1.36}
 }else{mode='hunt';B.z=Math.min(-40,B.z)}
 if(P.distanceTo(B)<1.55){const away=P.clone().sub(B).normalize();P.copy(B).addScaledVector(away,1.56)}
 constrain(P);B.x=clamp(B.x,-1.47,1.47)
 ring.visible=mode==='wind';ring.position.set(B.x,.058,B.z);ring.scale.setScalar(3.6);ring.material.opacity=.6+.35*Math.sin(clock*20)
 slash.visible=attack>.1&&attack<.39
 player.hit=Math.max(0,player.hit-dt*4);foe.hit=Math.max(0,foe.hit-dt*5)
 pose(player,running,Math.sin(attack/.52*pi),Math.sin(roll/.42*pi),clock)
 pose(foe,chase,mode==='wind'?sm(1.03-timer,0,.7):mode==='slam'?timer/.37:0,0,clock)
 if(hp<=0||bh<=0){foe.root.visible=bh>0;menu(hp<=0?'Has caído':'Verdugo derrotado')}
}
const walls=world.children.filter(o=>o.isMesh&&/stone_wall|weathered_planks/.test(o.name)),ray=new T.Raycaster()
function frame(now){
 const dt=clamp((now-last)/1000,0,.1);last=now
 if(!paused&&innerWidth>innerHeight){let remain=dt;while(remain>0&&!paused){step(Math.min(remain,.025));remain-=.025}}
 const d=-P.z,n=sm(d,32,43)
 sky.intensity=1.13-.73*n;sun.intensity=5.65-4.9*n
 sun.color.set(0xffdfb8).lerp(new T.Color(0x689fff),n)
 scene.background.set(0xcfe8ff).lerp(new T.Color(0x091634),n)
 scene.fog.color.set(0xc8d7e3).lerp(new T.Color(0x10233e),n);scene.fog.density=.018+.021*n
 animate(clock,d);water.visible=d>5&&d<39;wm.uniforms.clock.value=clock
 const aim=P.clone().add(new V(.47*n*Math.cos(yaw),1.32+.34*n,-.47*n*Math.sin(yaw))),back=new V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
 ray.set(aim,back);ray.far=4.65
 const hit=ray.intersectObjects(walls,false)[0]
 cam.position.copy(aim).addScaledVector(back,hit?Math.max(.32,hit.distance-.28):4.6)
 cam.lookAt(aim);torch.position.copy(P).addScaledVector(back,1.7);torch.position.y=2.53;torch.intensity=n*9.5+1
 player.root.visible=true
 $('hp').style.width=hp+'%';$('sp').style.width=sp+'%';$('bh').style.width=bh/1.8+'%'
 $('enemy').hidden=d<37;$('warn').textContent=mode==='wind'?'¡ESQUIVA!':''
 $('tips').textContent=d<37?'Avanza bajo los arcos hasta el Verdugo':!engaged?'Muévete para iniciar el duelo':clock<5?'Arrastra para mirar · Esquiva el golpe rojo':''
 r.render(scene,cam);r.shadowMap.autoUpdate=false
 window.statusDemo=[hp,bh,sp,d,mode];requestAnimationFrame(frame)
}
reset(44);step(0);frame(last)
}
boot().catch(e=>{console.error(e);document.getElementById('msg').innerHTML='No se pudo cargar el duelo. <button onclick="location.reload()">Reintentar</button>'})
