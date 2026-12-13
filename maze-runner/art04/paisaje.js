import * as T from '../vendor/three.module.js'
import {Kit,random,tau,cos,sin,PI,V,oak,finish} from './taller.js'
import {habitats} from './territorios.js'
import {mergeGeometries} from '../vendor/BufferGeometryUtils.js'

export function masonry(q,b,seed){
 const [rock,ground,green]=habitats[b],rng=random(seed),parts={},stone=[6,rock]
 const add=(g,name,c)=>{
 const p=g.attributes.position,arr=[],base=new T.Color(c)
 for(let i=0;i<p.count;i++){
 const x=p.getX(i),z=p.getZ(i),y=p.getY(i)
 const tint=base.clone().multiplyScalar(.83+.12*cos(x*2+z)+.11*sin(z*.55-y)+.12*sin(x*.53+z*2.7))
 if(b<=2&&y<.45)tint.lerp(new T.Color(green),.42*Math.max(0,cos(x+z*.65)))
 arr.push(tint.r,tint.g,tint.b)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(arr,3))
 ;(parts[name]??=[]).push(g.index?g.toNonIndexed():g)
 }
 function block(x,y,z,w,h,d,m=rock,a=0){
 const g=new T.BoxGeometry(w,h,d)
 const uv=g.attributes.uv,n=g.attributes.normal
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(n.getX(i)?d:w)/3.2+rng()*.024,uv.getY(i)*(n.getY(i)?d:h)/3.2)
 g.rotateY(a).translate(x,y+h/2,z)
 add(g,'wall_stone',m)
 }
 function crag(x,y,z,w,h,d){
 const g=new T.IcosahedronGeometry(1,q?2:1),p=g.attributes.position
 for(let i=0;i<p.count;i++){
 const a=p.getX(i),b=p.getY(i),c=p.getZ(i),m=.92+.085*sin(6*a+b*2)*cos(8*c)+.092*sin(b*6-a)
 p.setXYZ(i,x+a*w*m+b*w*.18,y+b*h*m,z+c*d*m)
 }
 g.computeVertexNormals();add(g,'rock',rock)
 }
 function floor(){
 const g=new T.PlaneGeometry(32,40,q?65:32,q?84:42).rotateX(-PI/2).translate(0,-.013,-3),uv=g.attributes.uv,p=g.attributes.position
 for(let i=0;i<uv.count;i++){
 const x=p.getX(i),z=p.getZ(i)
 uv.setXY(i,(x+.17*sin(z*.68))/4,(z+.17*cos(x*.72))/4)
 if(Math.abs(x)>8)p.setY(i,.16*sin(x*2+z)-.19)
 }
 g.computeVertexNormals();add(g,[0,2,3,5,6,7].includes(b)?'rock':'floor_stone',ground)
 }
 function bake(root){
 for(let [id,list] of Object.entries(parts)){
 function tex(s){
 const t=new T.TextureLoader().load('textures/'+id+s+'.jpg');t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
 }
 const map=tex((b<=2&&id!=='floor_stone'?'_moss':'')+'_diff')
 map.colorSpace=T.SRGBColorSpace
 const mat=new T.MeshStandardMaterial({map,normalMap:tex('_nor'),vertexColors:true,roughness:b===2?.51:.89})
 mat.color.setScalar(b===6?3.5:2.06)
 mat.normalScale.setScalar(.78)
 const mesh=new T.Mesh(mergeGeometries(list),mat)
 mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
 }
 }
 return {block,crag,floor,bake,stone}
}
export function arch(k,x,y,z,r,w,stone,trim,broken=0){
 const n=19
 for(let j=broken;j<n;j++){
 const a=(j+.017)*PI/n,b=(j+.983)*PI/n
 const co=(a,h)=>[x+h*cos(a),y+h*sin(a)]
 const e=r+w*(j===9?1.39:1+.05*sin(j*6))
 k.plate([co(a,r),co(a,e),co(b,e),co(b,r)],z,w*1.14,j===9?trim:stone,.019)
 }
 if(!broken)k.ring([x,y,z+w*.59],r+.045,.043,trim,'z',PI)
}
export function stump(k,x,z,width,depth,h){
 const long=width>depth,w=Math.max(width,depth),r=h*.494
 const pt=(a,y,d)=>[x+(long?a:d),y,z+(long?d:a)]
 const edge=.5*w
 k.flow([[-edge,.01],[-edge+.014,.94],[-.26*w,.99],[.08*w,.94],[.34*w,.98],[edge-.02,.93],[edge,.01]].map(([u,s])=>[...pt(u,r,0),s*r,s*r]),oak,13)
 for(let i=0;i<11;i++){
 const a=i*.557
 k.cord(Array.from({length:6},(_,l)=>pt(-edge+.05+l*(w-.12)/5,r*(1+.956*cos(a+.15*sin(i+l))),r*sin(a+.15*sin(i+l)))),.018,[4,i%2?0x48322a:0x90663c])
 }
}
export function tree(k,x,z,h,b,rng,canopy){
 const bark=[4,b===6?0x807d72:0x59402d]
 const a=rng()*tau
 const line=(t,off)=>[x+cos(a+off)*t*.63,t*h,z+sin(a+off)*t*.63]
 k.flow([[x,-.34,z,.81],[x,.29,z,.63],[...line(.26,.26),.416],[...line(.61,-.3),.31],[...line(.82,.09),.196],[...line(1,.34),.043]],bark)
 for(let i=0;i<8;i++){
 const f=a+i*2.39
 const pt=(l,y,d)=>[x+cos(f+d)*l,y,z+sin(f+d)*l]
 k.flow([[x,.9,z,.276],[...pt(.52,.28,0),.253],[...pt(1.05,.072,.16),.14],[...pt(1.83,-.034,-.01),.087],[...pt(2.4,-.17,.23),.002]],bark,6)
 let u=.34+i*.074,start=line(u,-.19),end=pt(2.25-rng(),h*u+1.62,.31)
 k.flow([[...start,.207],[...pt(1,h*u+.53,.12),.132],[...end,.059],[...pt(2.46,end[1]+.65,.43),.005]],bark,7)
 for(let j=0;j<4;j++){
 const tip=pt(1.4+rng()*1.7,end[1]+rng()*1.5,rng()-.27)
 k.flow([[...end,.061],[...tip,.008]],bark,5)
 if(b!==2||i%3)canopy.push(tip)
 if(b<=2&&j===0){
 const [X,Y,Z]=tip
 k.cord([tip,[X+.13,Y-.94,Z],[X-.14,Y-1.6,Z-.03],[X+.11,Y-1.72-rng()*1.76,Z+.1]],.017,[4,0x434d21])
 }
 }
 }
}
export function planting(root,b,q,points,crown,seed){
 const rand=random(seed),grass=new Kit(q),[,,green]=habitats[b]
 const cold=b===3||b>=6,reed=b===2
 for(let n=0;n<9+q*4;n++){
 const a=n*2.399,r=.19+rand()*.35,h=(.26+rand()*.41)*(reed?1.57:1),m=[cold?7:3,new T.Color(green).multiplyScalar(.44+rand()*.76).getHex()]
 if(cold)grass.flow([[cos(a)*r,-.06,sin(a)*r,.062],[cos(a)*r*1.4,h*.76,sin(a)*r*1.4,.066],[cos(a)*r*1.5,h,sin(a)*r*1.5,.001]],m,5,true)
 else grass.grid(2,5,(u,v)=>{
 const w=(u-.5)*(.02+(b===1?.26:b===5?.15:.086))*sin(PI*v)**.64,l=v*r
 return [cos(a)*l+sin(a)*w,v*h-.045+.014*cos(PI*u*2)-v**3*(b===5?.034:h*.41),sin(a)*l-cos(a)*w]
 },m)
 }
 function plant(k,sites,scale){
 if(!sites.length)return
 const m=new T.InstancedMesh(k.bake(),finish(),sites.length),o=new T.Object3D()
 sites.forEach((v,i)=>{o.position.set(...v);o.rotation.y=rand()*tau;o.scale.setScalar(scale*(.45+rand()));o.updateMatrix();m.setMatrixAt(i,o.matrix)})
 m.receiveShadow=true;m.castShadow=k!==grass||q===2;root.add(m)
 }
 plant(grass,points,1)
 if(crown.length){
 const leaf=new Kit(q)
 for(let j=0;j<(q?31:15);j++){
 const a=j*2.4,h=rand()*.38,l=.24+rand()*.56
 leaf.grid(2,2,(u,v)=>[cos(a)*l*v+sin(a)*(u-.5)*.24*sin(v*PI),h*v-.31*v*v+u*.068,sin(a)*l*v-cos(a)*(u-.5)*.24*sin(v*PI)],[3,j%3?green:0x445025])
 }
 plant(leaf,crown,q?1.66:1.88)
 }
}
