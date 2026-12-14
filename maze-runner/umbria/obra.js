import * as T from '../vendor/three.module.js'
import {floor,ground,arches,lights,props,inside,clamp,N,X,Z,line} from './plan.js'
import {stone} from './lumbre.js'
const {sin,cos,PI}=Math,tau=2*PI
const iron=[.26,.235,.21],brass=[.87,.6,.28],wood=[.45,.28,.155],ash=[.8,.78,.7],ivory=[1.11,1.08,1.02],black=[.12,.105,.094]
const V=T.Vector3
// Geometría consolidada por tramos. Caras exteriores y base enterrada se omiten.
export class Batch {
 constructor(){this.pos=[];this.n=[];this.c=[];this.k=[];this.off=[];this.faces=[]}
 quad(a,b,c,d,ink=ash,k=1,shift=[0,0],grad=null){
  const u=new V().fromArray(b).sub(new V().fromArray(a)),v=new V().fromArray(d).sub(new V().fromArray(a))
  u.cross(v).normalize()
  if(k===0&&u.y<0)u.negate()
  let j=this.pos.length/3
  for(const [i,p] of [a,b,c,d].entries()){
   this.pos.push(...p);this.n.push(u.x,u.y,u.z);this.k.push(k);this.off.push(...shift)
   this.c.push(...(grad?.[i]||ink))
  }
  this.faces.push(j,j+1,j+2,j,j+2,j+3)
 }
 box(x,y,z,w,h,d,c=ash,k=1,rot=0){
  const ring=Y=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([i,j])=>[x+(i*w*cos(rot)+j*d*sin(rot))*.5,Y,z+(j*d*cos(rot)-i*w*sin(rot))*.5])
  const a=ring(y),b=ring(y+h)
  this.quad(...b,c,k)
  for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(a[i],a[j],b[j],b[i],c,k)}
  if(y>.1)this.quad(...a.reverse(),c,k)
 }
 turn(x,y,z,profile,c=ash,k=1,n=10){
  let r
  for(const [h,w] of profile){
   const b=Array.from({length:n},(_,i)=>[x+w*sin(tau*i/n),y+h,z+w*cos(tau*i/n)])
   if(r)for(let i=0;i<n;i++){let j=(i+1)%n;this.quad(r[i],r[j],b[j],b[i],c,k)}
   r=b
  }
 }
 beam(a,b,r,s,c,k=3,n=6){
  const A=new V(...a),B=new V(...b),dir=B.clone().sub(A).normalize()
  const u=new V(0,1,0);if(Math.abs(dir.y)>.94)u.set(1,0,0)
  u.cross(dir).normalize();const v=dir.clone().cross(u)
  function pt(p,t,r){return p.clone().addScaledVector(u,r*cos(t)).addScaledVector(v,r*sin(t)).toArray()}
  for(let j=0;j<n;j++){
   let l=tau*j/n,h=tau*(j+1)/n
   this.quad(pt(A,l,r),pt(A,h,r),pt(B,h,s),pt(B,l,s),c,k)
  }
 }
 mesh(material){
  const g=new T.BufferGeometry()
  for(const [id,a,count] of [['position',this.pos,3],['normal',this.n,3],['ink',this.c,3],['kind',this.k,1],['shift',this.off,2]])g.setAttribute(id,new T.Float32BufferAttribute(a,count))
  g.setIndex(this.faces);g.computeBoundingSphere()
  return new T.Mesh(g,material)
 }
}
export async function build(scene){
 const env=await stone(),sectors=new Map(),moving=[],fires=[],chunks=[]
 let seed=414
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function cell(x,z){
  const i=Math.floor(x/5),j=Math.floor(z/5),id=i+32*j
  if(!sectors.has(id))sectors.set(id,{b:new Batch(),x:5*i+2.5,z:5*j+2.5})
  return sectors.get(id).b
 }
 function dynamic(b,x,y,z,id){
  const m=b.mesh(env.mat);m.position.set(x,y,z);m.name=id;scene.add(m);moving.push(m);return m
 }
 function fern(b,x,y,z,h,wet=false){
  const a=rnd()*tau
  for(let i=0;i<7;i++){
   const t=a+2.4*i,r=h*(.34+.57*rnd()),l=h*(.52+rnd()*.66),w=.135*l
   const c=wet?[.21+rnd()*.2,.36+rnd()*.28,.14]:[.22+rnd()*.17,.26+rnd()*.17,.085]
   const p=(u,v,Y)=>[x+r*u*sin(t)+w*v*cos(t),y+l*Y,z+r*u*cos(t)-w*v*sin(t)]
   const start=p(0,0,-.045),tip=p(1,0,.54+rnd()*.58),mid=p(.4,0,.69)
   for(let s of [-1,1])b.quad(start,p(.47,s,.59),tip,mid,c,3)
  }
 }
 const dirs=[[1,0],[-1,0],[0,1],[0,-1]]
 // Desgaste y oclusión de contacto continuos, incluidos los encuentros de esquina.
 function tint(x,z){
  let a=0
  for(const [i,j] of dirs)if(!floor(x+i*.46,z+j*.46)||!floor(x+i*.46-.03,z+j*.46-.03))a++
  const wet=x>10&&z>-24&&z<0
  let k=(.9+.08*cos(x*2+z)*sin(z*.95))*(a?.54:1)
  for(const o of props)if(inside(o,x,z,.57))k*=.7
  return [k*(wet?.77:1),k*(wet?1.18:1),k*(a?.61:.97)]
 }
 function pt(x,z){return [x,ground(x,z),z]}
 for(let z=-52;z<12;z++)for(let x=-28;x<21;x++){
  if(!floor(x,z))continue
  let b=cell(x+.5,z+.5)
  const corners=[pt(x,z),pt(x,z+1),pt(x+1,z+1),pt(x+1,z)]
  b.quad(...corners,ash,0,[0,0],corners.map(([u,,v])=>tint(u,v)))
  for(const [i,j] of dirs){
   if(floor(x+i,z+j))continue
   const cx=x+.5+i*.5,cz=z+.5+j*.5,span=(z< -34?6.4:3.47)+.13*sin(cx+cz*.82)
   const f=(t,y,l=0)=>{let u=cx+t*j+l*i,v=cz-t*i+l*j;return[u,ground(cx+t*j,cz-t*i)+y,v]}
   let shift=[-i*.34,-j*.34]
   for(const [h,v,low,high] of [[-.08,.49,[.35,.37,.22],[.84,.85,.66]],[.49,span,ivory,[.73,.69,.65]]]){
    b.quad(f(-.5,h),f(.5,h),f(.5,v),f(-.5,v),ash,1,shift,[low,low,high,high])
   }
   const y=ground(cx,cz)
   // Remate con canto roto y junta retraída.
   const H=span+rnd()*.09
   for(const [l,h,a,d] of [[-.08,H+.14,-.098,H+.05],[-.098,H+.05,-.05,span-.16]]){
    b.quad(f(-.492,d,a),f(.492,d,a),f(.492,h,l),f(-.492,h,l),ash,1,shift)
   }
   b.quad(f(-.49,H+.14,-.08),f(.49,H+.14,-.08),f(.49,H+.11,.41),f(-.49,H+.11,.41),[.55,.54,.49],1,[-i*.61,-j*.61])
   if((i?z:x)%5===0){
    // Contrafuerte somero, sin ocupar el eje de paso.
    for(let n=0;n<5;n++){
     let h=span/5
     b.box(cx-i*.074,y+h*n,cz-j*.074,i?.14:.64,h-.015,i?.64:.14,[.73,.71,.67])
    }
    b.box(cx-i*.1,y+.27,cz-j*.1,i?.24:.74,.15,i?.74:.24,ivory)
   }
   const wet=cx>10&&z> -22
   for(let m=0;m<(wet?6:3);m++){
    const [u,h,v]=f(rnd()-.5,.015,-.09-rnd()*.37)
    let r=.045+rnd()**3*.17
    if(rnd()<.42)b.turn(u,h-.065,v,[[0,r],[.047,r*1.1],[r*.63+.04,r*.34],[r*.72+.04,.001]],[.29,.29,.2],3,4)
    else if(rnd()<(wet?.93:.67))fern(b,u,h-.011,v,(.12+rnd()**2*.42)*(wet?1.8:1),wet)
   }
   if((rnd()<.15||wet)&&z> -35){
    let u=f(.08,span,-.125)
    const len=2+Math.floor(rnd()*8)
    for(let k=1;k<=len;k++){
     const v=f(.14*sin(k*.82),span-k*.31,-.15)
     b.beam(u,v,.023,.021,[.23,.25,.085],3,3)
     for(const s of [-1,1]){
      const leaf=f(.14*sin(k*.82)+s*.154,span-k*.31-.12,-.23)
      b.quad(u,[leaf[0],leaf[1]+.14,leaf[2]],leaf,v,[.22,.31+rnd()*.08,.14],3)
     }
     u=v
    }
   }
  }
 }
 for(const [x,z,width,rot] of arches){
  const b=cell(x,z),y=ground(x,z),r=width*.5-.13
  const p=(a,w,h)=>[x+(rot?h:w*cos(a)),y+2.56+w*sin(a),z+(rot?w*cos(a):h)]
  for(let j=0;j<13;j++){
   const a=j*PI/13,l=a+.237,t=r+(j===6?.64:.43)
   for(let s of [-.38,.38]) b.quad(p(a,r,s),p(l,r,s),p(l,t,s),p(a,t,s),j===6?[1.24,1.05,.74]:ivory,1)
   for(let q of [r,t])b.quad(p(a,q,-.38),p(l,q,-.38),p(l,q,.38),p(a,q,.38),ash,1)
  }
  for(const s of [-1,1]){
   const [u,,v]=p(0,s*r,0)
   b.turn(u,y,v,[[0,.27],[.25,.25],[.39,.19],[2.28,.19],[2.44,.32],[2.59,.31]],ivory,1,8)
  }
 }
 for(const [k,x,z,w,d,h] of props){
  const b=cell(x,z),y=ground(x,z)
  if(k==='pilar'){
   b.box(x,y,z,1.19,.25,1.19,ash)
   b.turn(x,y,z,[[.25,.59],[.48,.57],[.54,.43],[h-.5,.41],[h-.42,.48],[h-.34,.5],[h-.3,.445],[h-.16,.64],[h,.63],[h,.001]],ivory,1,10)
   for(let t of [.6,h-.48])b.turn(x,y,z,[[t,.45],[t+.079,.46]],brass,3)
  }else if(k==='tinaja'){
   b.turn(x,y,z,[[0,.21],[h*.62,w*.45],[h*.89,.158],[h,.171],[h,.123],[h*.72,.125],[h*.69,0]],wood,3,11)
   b.turn(x,y,z,[[h*.68,w*.435],[h*.72,w*.41]],brass,3,11)
  }else if(k==='tumba'||k==='terraza'||k==='tocón'||k==='trepa'){
   b.box(x,y,z,w,h-.14,d,ash)
   b.box(x,y+h-.14,z,w+.055,.14,d+.06,ivory)
   if(k==='tumba'){
     b.box(x,y+h,z,.12,.038,1.84,brass,3);b.box(x,y+h,z-.35,.73,.038,.12,brass,3)
     b.turn(x,y+h,z-.65,[[0,.21],[.16,.122],[.26,.001]],[.21,.65,.95],4,6)
   }
  }else if(k==='sello'||k==='tapiz'){
   const m=new Batch()
   if(k==='sello'){
    for(let i=-6;i<=6;i++){
     m.box(i*.31,0,0,.102,h,.11,iron,3)
     m.turn(i*.31,0,0,[[0,.004],[.28,.136],[.32,.04]],brass,3,5)
    }
    for(let t of [.42,1.96,2.1,3.8])m.box(0,t,0,w,.121,.19,iron,3)
    m.box(0,1.25,0,.64,.78,.26,brass,3)
    m.box(0,1.44,.14,.08,.28,.06,black,3)
   }else{
    m.box(0,0,0,.32,3.8,2.25,ash)
    for(let t of [-1,1])m.beam([.19,1,t*.27],[.19,1.84,-t*.27],.034,.03,[.36,.74,.72],4)
   }
   dynamic(m,x,y,z,k)
  }else if(k==='bajo'||k==='salto'||k==='raíz'){
   const a=k==='bajo',v=k==='raíz',l=y+(a?h+.42:.31)
   b.beam([x-.056,l,z-d*.52].map((e,i)=>v?[x-w*.51,l,z][i]:e),v?[x+w*.51,l,z]:[x+.05,l,z+d*.52],a?.46:.34,a?.46:.285,v?wood:ivory,v?3:1,10)
   if(v)for(let s of [-1,1])b.beam([x+s*.79,l,z],[x+s*1.2,l+.05,z+s*.6],.14,.046,wood)
   else for(let s of [-1,1])b.beam([x+s*.035,l,z+s*d*.38],[x+s*.04,l,z+s*d*.46],a?.51:.37,a?.51:.37,brass)
  }else if(k==='árbol'){
   let q=[x,y,z]
   for(let i=0;i<6;i++){
    const a=[x+.57*sin(i*1.15),y+i*.83+.86,z+.36*cos(i)]
    b.beam(q,a,.72-i*.091,.64-i*.09,[.24,.19,.119],3,8)
    if(i>1){
     let tip=[a[0]+sin(i*4.2)*2.1,a[1]+1.7,a[2]+2*cos(i*4.2)]
     b.beam(a,tip,.29,.047,wood)
     for(let j=0;j<11;j++)fern(b,tip[0]+.4*cos(j),tip[1]-.3,tip[2]+.4*sin(j),1.2,true)
    }
    q=a
   }
   for(let j=0;j<10;j++){
    const t=j*2.39
    b.beam([x,.87,z],[x+1.86*cos(t),-.036,z+1.96*sin(t)],.4,.046,[.31,.24,.13])
    fern(b,x+1.31*cos(t),0,z+1.32*sin(t),.84,true)
   }
  }else if(k==='cofre'||k==='caja'||k==='banco'){
   b.box(x,y,z,w,h*.79,d,wood,3)
   for(let s of [-1,1])b.box(x+s*w*.34,y,z,.089,h*.8,d+.035,iron,3)
   if(k==='cofre'){
    const lid=new Batch()
    for(let j=0;j<5;j++)lid.box(0,j*.042,.39,w,.049,.84-j*j*.028,wood,3)
    for(let s of [-1,1])lid.box(.41*s,0,.39,.083,.234,.813,brass,3)
    lid.box(0,-.111,.84,.16,.22,.059,[1,.72,.26],4)
    dynamic(lid,x,y+h*.8,z-.39,'lid')
   }else{
    b.box(x,y+h*.77,z,w+.12,.14,d+.12,wood,3)
    for(let j=0;j<6;j++)b.turn(x+sin(j*3.78)*.55,y+h*.77+.14,z+cos(j*3.78)*.28,[[0,.11],[.19,.12],[.25,.047],[.36,.052],[.36,0]],j%2?brass:[.16,.59,.52],3,7)
   }
  }
 }
 for(const [x,z,h,dx,dz] of lights){
  const b=cell(x,z),y=h+ground(x,z)
  b.beam([x-dx*.29,y-.63,z-dz*.29],[x,y-.45,z],.085,.054,iron)
  b.turn(x,y,z,[[-.7,.038],[-.08,.105],[0,.001]],wood,3,8)
  for(let j of [-.51,-.22,-.13])b.turn(x,y,z,[[j,.092],[j+.062,.128]],j===-.13?brass:iron,3,8)
  fires.push([x,y,z])
 }
 // Rueda votiva del fondo de la basílica.
 const apse=cell(0,-51)
 for(let j=0;j<36;j++){
  const p=(i,r)=>[r*cos(i*tau/36),5.24+r*sin(i*tau/36),-51.2]
  for(let r of [2.28,2.56,3.37])apse.beam(p(j,r),p(j+1,r),.058,.058,brass)
  apse.beam(p(j,2.31),p(j+.38,j%3?2.89:3.39),.057,.04,[1,.59,.21],4,4)
 }
 for(const {b,x,z} of sectors.values()){
  const m=b.mesh(env.mat)
  scene.add(m);chunks.push({x,z,m})
 }
 const fire=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
 uniforms:{time:env.u.time},vertexShader:`varying vec2 v;varying float seed;
 void main(){v=uv-.5;vec4 o=instanceMatrix[3];seed=o.x*8.+o.z;vec4 p=modelViewMatrix*o;p.xy+=position.xy*2.08;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec2 v;varying float seed;uniform float time;
 void main(){float a=time*7.+seed; vec2 p=v;
 p.x+=.014*sin(a+p.y*28.)+.008*cos(a*1.7-p.y*62.);
 float h=length(vec2(p.x*2.37,p.y*(1.16+.2*cos(a))));
 float t=1.-smoothstep(.032,.077,h+max(0.,p.y*.35));
 float g=exp(-length(v)*10.)*(.46+.085*sin(a));
 gl_FragColor=vec4(vec3(1.,.51,.115)*g+vec3(1.,.76,.22)*t+vec3(1.,.89,.63)*(1.-smoothstep(.006,.045,h)),1.);}`}),fires.length)
 fire.frustumCulled=false;scene.add(fire)
 const M=new T.Matrix4()
 function update(p,t,yaw,range,delta){
  env.reveal(p,range)
  const u=env.u;u.hero.value.set(p.x,p.y,p.z);u.rear.value.set(sin(yaw),cos(yaw));u.time.value=t;u.range.value=range
  let closest=Infinity,count=0
  for(const [x,y,z] of fires){
   const dist=(x-p.x)**2+(z-p.z)**2
   if((x-p.x)*sin(yaw)+(z-p.z)*cos(yaw)>2.35||dist>range*range||!line(p.x,p.z,x,z,p.gate,p.secret))continue
   if(closest>dist){closest=dist;u.torch.value.set(x,y,z)}
   fire.setMatrixAt(count++,M.makeTranslation(x,y+.045,z))
  }
  if(closest===Infinity)u.torch.value.set(p.x+5,p.y+5,p.z+3)
  fire.count=count;fire.instanceMatrix.needsUpdate=true
  u.flick.value=.98+.034*sin(t*8)+.026*sin(14*t)
  for(const {m,x,z} of chunks){
   m.visible=false
   if(Math.hypot(p.x-x,p.z-z)>range+4)continue
   for(let i=-2;!m.visible&&i<=2;i++)for(let j=-2;j<=2;j++){
    if(env.pixels[(z+j+Z-.5)*4*N*1+(x+i+X-.5)*2]||env.pixels[((z+j+Z-.5)*2+1)*2*N+(x+i+X-.5)*2+1]){m.visible=true;break}
   }
  }
  for(const m of moving){
   const a=m.position;if(m.name==='sello')a.y=Math.min(5,a.y+(p.gate?delta*2.9:0))
   if(m.name==='tapiz')a.y=Math.max(-4,a.y-(p.secret?delta*2.5:0))
   if(m.name==='lid'&&p.opened.has(a.x))m.rotation.x=Math.max(-1.68,m.rotation.x-delta*3.9)
  }
  return closest
 }
 return {update,env,chunks,moving}
}

