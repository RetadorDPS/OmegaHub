import * as T from '../vendor/three.module.js'
import {BeastModel,hasBeast} from '../src/beast3d.js'
import {speciesV} from '../src/data/species.js'
import {Kit,V,cos,sin,tau,PI,iron,gold,bone,dark,oak,gem,rust,random} from './taller.js'

function native(d){
 if(!hasBeast(d.base))throw Error('Sin plantilla '+d.base)
 const g={id:7,x:0,y:0,fx:0,fy:1,posture:'warn',state:1,V:speciesV(d.base)},m=new BeastModel(d.base,g)
 m.heading=PI/2;m.walk=0
 m.root.traverse(o=>o.userData.keep04=true)
 let last=0
 return {obj:m.root,dispose:()=>m.dispose(),tick(t,p){
 const dt=Math.max(.001,Math.min(.1,t-last));last=t
 g.y+=dt*(p===2?4:p===1?2:0)
 const f=t%1.6
 g.atk=p===3&&f<1.2?{kind:'bite',phase:f<.5?'wind':f<.7?'strike':'recover',t:f<.5?f:f<.7?f-.5:f-.7}:null
 m.update(g,t,dt,{night:false});m.root.position.set(0,0,0)
 }}
}
// Altura de cadera, semiancho, fondo, pares de patas, revestimiento, pigmento y familias anatómicas.
const forms=[
 [.68,.216,.56,2,10,0x96623e,'cat tuft'],
 [.21,.27,.68,2,8,0x416155,'tail sail'],
 [1.01,.19,.39,1,10,0x879a91,'bird'],
 [.24,.29,.4,2,10,0x49332b,'dig'],
 [.54,.13,.47,2,8,0x4c7039,'bug praying'],
 [.12,.24,.53,0,9,0x97805e,'snail'],
 [.78,.18,.42,1,8,0xad7241,'runner tail'],
 [.205,.167,.89,0,8,0x255265,'tail fin'],
 [.34,.54,.39,4,8,0x456479,'bug crab'],
 [.93,.43,.88,2,10,0x482f24,'ox mane'],
 [.59,.14,.4,3,8,0x722d20,'bug wings fire'],
 [.86,.204,.175,1,9,0x71503f,'man'],
 [1.12,.21,.6,3,10,0x5c4232,'tuft antler'],
 [.37,.52,.52,2,9,0x395036,'frog'],
 [.77,.36,.25,1,6,0x775940,'man hood'],
 [.93,.28,.53,1,10,0x314454,'bird triple'],
 [.42,.43,.8,2,8,0x45535e,'dig crystal'],
 [.34,.31,.57,4,8,0x582e22,'bug crab sting'],
 [.62,.34,.62,4,8,0x313947,'bug crystal'],
 [.64,.42,.71,2,10,0x552f22,'mane pig fire'],
 [.94,.21,.41,1,8,0x497885,'runner wings fin'],
 [.64,.22,.21,1,9,0x805337,'man axe hood'],
 [.32,.32,.5,0,9,0x435546,'squid'],
 [.3,.26,.95,6,8,0x84472e,'bug drill fire'],
 [1,.38,.55,3,4,0x58432a,'antler tree mane'],
 [.65,.51,.73,0,8,0x155454,'squid coral'],
 [.98,.32,.19,1,0,0x3e4a4b,'man bell'],
 [.92,.44,.82,0,8,0x272645,'fin wings tail fire star']
]
const sides=[-1,1]
export function creature(d,q){
 if(d.category==='nativa')return native(d)
 const idx=d.i+({salvaje:0,alfa:12,guardian:24}[d.category]),[h,w,l,pairs,tile,col,flags]=forms[idx]
 const flag=x=>flags.split(' ').includes(x),scale=idx>=24?2.45:idx>=12?1.38:1
 const skin=[tile,col],hide=[tile,new T.Color(col).multiplyScalar(.42).getHex()],pale=[tile,new T.Color(col).lerp(new T.Color(0xdcb783),.33).getHex()],light=flag('fire')?[7,0xff6821]:gem
 const obj=new T.Group(),body=new T.Bone(),k=new Kit(q),bones=[],rnd=random(idx+345),bug=flag('bug')
 obj.name=d.id;obj.scale.setScalar(scale);obj.add(body);body.name='tórax';body.position.y=h
 function joint(parent,name,x,y,z,make,move){
 const b=new T.Bone(),g=new Kit(q)
 b.name=name;b.position.set(x,y,z);parent.add(b)
 make(g,b);b.add(g.mesh());bones.push((...args)=>move(b,...args));return b
 }
 function thorn(g,a,b,c,r,m=bone){
 g.flow([[...a,r],[...b,r*.62],[...c,.0005]],m,6)
 }
 const depth=Math.min(w*1.12,h*.88)
 k.flow([[-.01,0,-l,.01],[0,.054,-l*.8,w*.81,depth*.83],[0,0,-l*.4,w*.94,depth*.94],[0,.018,0,w*.85,depth*.92],[0,.034,l*.41,w*1.07,depth*1.13],[0,.017,l*.78,w*.88,depth*.87],[0,0,l,.01]],skin,14+q*4)
 const man=flag('man'),bird=flag('bird'),neck=man?.7:bird?.54:flag('praying')?.47:flag('tree')?.32:flag('ox')?-.14:.05
 const r=man?.142:bird?.095:flag('dig')?.176:Math.min(.34,w*.76)
 if(man){
 k.flow([[0,-.08,0,w,.17],[0,.19,0,w*.73,.125],[0,.42,0,w*1.22,.174],[0,.5,0,w*1.29,.156],[0,.64,0,.087]],skin)
 if(flag('bell')){
 for(let i=0;i<4;i++){
 let y=.1+i*.127
 k.flow([[0,y,0,.54-i*.056,.36-i*.038],[0,y+.024,0,.544-i*.056,.36-i*.038],[0,y+.115,0,.437-i*.056,.304-i*.038]],i%2?dark:skin,16,true)
 k.ring([0,y,0],.54-i*.056,.015,gold,'y').scale(1,1,.67)
 }
 k.clasp(0,.35,.32,.106,light)
 }else for(let i=0;i<12;i++){
 let a=tau*i/12
 thorn(k,[.21*sin(a),.21,.15*cos(a)],[.25*sin(a),0,.19*cos(a)],[.3*sin(a),-.28-.16*rnd(),.24*cos(a)],.074,i%2?hide:[3,0x592c27])
 }
 }
 if(flag('squid'))k.flow([[0,0,0,w],[0,.37,0,w*.92],[0,.82,-.15,w*.66],[0,.99,-.35,.025]],skin,16)
 if(flag('snail')){
 let spiral=Array.from({length:57},(_,i)=>{let a=i*.257,s=.019*Math.exp(a*.209);return [0,.38+cos(a)*s,-.11+sin(a)*s,s*.55+.03,s*.49+.024]})
 k.flow(spiral,[5,0xac6e3b],14)
 for(let i=31;i<56;i+=2)k.stone(spiral[i].slice(0,3),[spiral[i][3]*1.12,.045,.045],bone)
 }
 if(bug||flag('sail')||flag('crystal')||flag('fin')||flag('tree')){
 for(let j=0;j<8;j++){
 const z=(j-4)*l*.217,a=Math.sin((j+1)*.349)
 k.flow([[0,.032,z,w*(.72+.28*a),depth*a],[0,.052,z+l*.15,w*(.74+.28*a),depth*a+.03],[0,0,z+l*.23,w*.68,depth*.67]],j%3===0?hide:skin,12,true)
 if(!bug||flag('crystal'))thorn(k,[0,depth*.7,z],[0,depth+.093*a,z-.035],[0,depth+.36*a,z-.16],.062,flag('crystal')?light:pale)
 }}
 const muzzle=bird?.46:flag('frog')?.13:flag('drill')?.59:r*1.34
 const hz=man?0:l*1.06,hy=neck
 for(const a of flag('triple')?[-1,0,1]:[0]){
 const x=a*.32,yy=hy-.175*Math.abs(a)
 if(!man)k.flow([[0,.01,l*.51,w*.72],[x*.5,yy*.5,l*.66,w*.53],[x,yy*.86,l*.79,r*.76],[x,yy,hz,r*.79]],skin)
 joint(body,'cráneo'+a,x,yy,hz,(g,b)=>{
 if(flag('squid')||flag('star')||bug){
 // Máscaras de placas superpuestas y mandíbulas laterales.
 const inside=flag('star')?light:hide
 g.flow([[0,0,-r,r],[0,.03,0,r*1.3,r*.94],[0,.03,r,r*.75,r*.57],[0,-.02,r*1.36,.002]],inside,10,true)
 for(let s of sides){
 for(let j=0;j<4;j++){
 const u=r*(1.12-.116*j)
 thorn(g,[s*u*.73,r*.23,r*.59-j*.07],[s*u*1.18,r*.56,r*.56-j*.09],[s*u*1.6,r*(1.12+j*.21),-r*.31-j*.125],r*.37,flag('squid')?pale:gold)
 g.stone([s*u*.66,r*(.27-j*.112),r*(.88+.12*j)],[r*.14,r*.088,r*.178],light)
 }
 joint(b,'pinza'+s,s*r*.67,-r*.23,r*.54,g=>{
 thorn(g,[0,0,0],[s*r*.45,-r*.28,r*.83],[-s*r*.49,-r*.09,r*1.63],r*.41,bug?bone:gold)
 },(b,t,v,p)=>b.rotation.y=s*(.12*sin(t*4)+.48*p))
 }
 }else if(flag('bell')||flag('hood')){
 g.flow([[0,-r,0,r*1.55],[0,r*.1,0,r*1.18],[0,r,-.024,r],[0,r*1.58,-.05,.001]],flag('bell')?gold:hide,12)
 g.ring([0,0,.162],.092,.014,gold);g.stone([0,0,.161],[.088,.09,.024],dark)
 g.clasp(0,0,.19,.035,light)
 }else{
 g.flow([[0,0,-r,.01],[0,0,-r*.51,r*.91,r],[0,0,.014,r*1.05,r*.87],[0,-.01,r*.63,r*.82,r*.63],[0,-r*.18,r*.96,r*.49,r*.38],[0,-r*.18,muzzle,r*(bird||flag('drill')?.01:.38),r*.19],[0,-r*.27,muzzle+.012,.001]],skin,16)
 g.stone([0,-r*.14,muzzle],[r*.34,r*.19,.027],hide)
 joint(b,'mandíbula',0,-r*.38,.01,g=>g.flow([[0,0,0,r*.78,r*.4],[0,-.015,muzzle*.78,r*.47,r*.21],[0,0,muzzle*.975,.004]],pale),(b,t,v,s)=>b.rotation.x=.04+s*.62)
 for(let s of sides){
 let u=s*r*.707
 g.stone([u,r*.19,r*.72],[r*.129,r*.112,r*.133],dark)
 g.stone([u,r*.195,r*.823],[r*.072,r*.059,r*.061],idx>=12?light:[7,0xe68c37])
 g.cord([[s*r*.96,r*.32,r*.23],[u,r*.37,r*.735],[s*r*.36,r*.253,r*.884]],r*.106,hide)
 if(flag('cat')||flag('tuft')){
 for(let j=0;j<22;j++){
 const y=r*(.44-rnd()*.82),z=r*(.16+rnd()*.46)
 thorn(g,[u,y,z],[u*1.38,y-.02,z],[u*(1.55+rnd()*.41),y-.053-rnd()*.055,z-.049],.023,j%3?pale:hide)
 }
 }
 if(flag('cat')||flag('tuft'))thorn(g,[u,r*.53,0],[u*1.34,r*1.53,-.01],[u*1.59,r*2.08,-.059],.064,hide)
 if(flag('pig')||flag('ox'))thorn(g,[u,-r*.41,muzzle*.7],[s*r*1.29,-.016,muzzle],[s*r*1.14,r*.48,muzzle+.055],.055)
 if(flag('snail')||bug)thorn(g,[u,.03,0],[u*1.42,.16,.08],[u*2,.24,.17],.016,hide)
 if(!bird&&!bug&&!man)for(let i=0;i<3;i++)thorn(g,[s*r*.385,-r*.23,muzzle*.85-i*.029],[s*r*.366,-r*.37,muzzle*.87-i*.029],[s*r*.344,-r*(.69-i*.09),muzzle*.88-i*.029],r*.068)
 }
 }
 },(b,t,v,s)=>{b.rotation.x=.037*sin(t*2)+.32*s;b.rotation.y=.095*sin(t)+a*.35})
 }
 const strike=new T.Object3D();strike.name='ataque';strike.position.set(0,hy,hz+muzzle);body.add(strike)
 for(let s of sides){
 if(flag('mane')||flag('tree')||flag('cat'))for(let j=0;j<43;j++){
 let a=rnd(),x=s*w*(a*.96),y=depth*(1-a*.64),z=l*(.25+rnd()*.6)
 thorn(k,[x,y*.66,z],[x*1.09,y+.038,z-.046],[x*1.34,y+(flag('cat')?.073:.195)-.24*a,z-.18],.047,j%3?hide:skin)
 }
 if(flag('tree')||flag('antler')||flag('coral'))for(let u=0;u<3;u++){
 const m=flag('coral')?[5,0xb9553e]:oak,y=flag('tree')?1.49:1
 let last=[s*.13,.09,l*.47]
 for(let j=0;j<6;j++){
 const x=s*(.23+.082*j+.12*u+.09*sin(j*2)),b=y*(.25+j*.135)-.18*u,z=l*.51-.26*u+rnd()*.12
 thorn(k,last,[(last[0]+x)/2,b-.13,z],[x,b,z],.112-.013*j,m)
 k.cord([last,[x,b,z]],.066-j*.008,m)
 thorn(k,[x,b,z],[x*1.21,b+.132,z-.06],[x*1.19,b+.31,z-.09],.041,j===5?light:m)
 last=[x,b,z]
 }
 }
 if(man||flag('crab')||flag('praying')||flag('dig')){
 let arm=man?.49:.08,length=man?-.63:flag('praying')?.47:.19
 joint(body,'brazo'+s,s*w*.86,arm,man?0:l*.66,g=>{
 const x=s*(man?.22:.29),m=flag('bell')?gold:skin
 g.flow([[0,0,0,.095],[x*.43,-.028,.013,.124],[x,length*.48,.09,.067],[x,length*.66,.17,.099],[x*.89,length,.29,.063],[x*.84,length,.39,.001]],m)
 if(flag('bell'))for(let i=0;i<3;i++)g.ring([x,length*.48-i*.083,.146],.139,.035,gold,'y')
 if(flag('crab')||flag('praying'))for(let a of sides)thorn(g,[x,length,.25],[x,length+.1*a,.493],[x*.61,length+(flag('praying')?-.4:.044*a),.71],.087,hide)
 else for(let j=0;j<4;j++)thorn(g,[x*.8+.028*j-.044,length,.29],[x*.84+.026*j-.044,length-.039,.39],[x*.76+.024*j-.044,length-.105,.47-j*.016],.018,bone)
 if(flag('axe')){g.cord([[x,-.84,.086],[x,-.37,.91]],.027,oak);g.plate([[-.47,.69],[-.65,.85],[-.18,.93]],x,.03,iron).rotateY(PI/2)}
 },(b,t,v,p)=>b.rotation.x=.28*s*v*sin(t*6)-p*(man?1:-.77))
 }
 if(bird||flag('wings')){
 joint(body,'ala'+s,w*.74*s,depth*.38,0,g=>{
 const span=flag('star')?1.75:bird?.84:.68
 g.grid(12,6,(a,b)=>[s*span*a,.17*sin(PI*a)-.09*b,.31*(1-b)-b*(l+.07)*(1-a)-a*.27],skin)
 for(let j=0;j<14;j++){
 const x=s*(.025+span*j/14)
 thorn(g,[x,.14*sin(j*.224),.17-.26*j/14],[x*1.16,.11,-.26],[x*1.31,-.158,-l*(1-j/27)-.27],span*.062,j%4?hide:flag('star')?light:pale)
 }
 },(b,t,v,p)=>b.rotation.z=s*((bird?-.29:.24)+(.113+.53*v)*sin(t*(bug?18:4))+.37*p))
 }
 for(let j=0;j<pairs;j++){
 const f=pairs===1?.5:j/(pairs-1),leg=h-(man?.02:0),dx=s*(bug?.48:flag('frog')?.29:.054),bend=bug?.34:-leg*.37
 joint(obj,'pata'+s+'_'+j,s*w*(man?.51:.68),leg,(.52-f)*l*1.24,g=>{
 let b=bug?.049:Math.min(.175,w*.62),dz=bug?(.47-f)*.69:0
 g.flow([[0,.065,0,b*.43],[dx*.29,.01,0,b],[dx*.69,bend*.58,.048+dz*.4,b*.91],[dx,bend,.116+dz,b*.62],[dx*1.15,bend-.077,.088+dz,b*.69],[dx*1.28,-leg*.74,-.05+dz,b*.397],[dx*1.31,-leg+.052,dz,b*.39],[dx*1.31,-leg+.037,dz+.069,b*.54,.037],[dx*1.31,-leg+.023,dz+.14,.002]],bug?hide:skin)
 if(!bug){
 g.stone([dx*1.3,-leg+.046,dz+.05],[b*.592,.051,b*.64],hide,2)
 if(flag('bell'))for(let j=0;j<4;j++)g.flow([[dx,-.31-j*.13,.09,.157],[dx,-.414-j*.13,.046,.128],[dx,-.44-j*.13,.043,.144]],j%2?dark:gold,8,true)
 }
 for(let u=-1;u<2;u++)thorn(g,[dx*1.3+u*.026,-leg+.05,dz+.062],[dx*1.3+u*.027,-leg+.03,dz+.112],[dx*1.3+u*.032,-leg+.006,dz+.165-.018*Math.abs(u)],.016,flag('tree')?oak:bone)
 },(b,t,v,p,phase)=>{
 const a=phase+j*2.77+s*PI/2
 b.position.y=leg+.1*v*Math.max(0,sin(a));b.position.z=(.52-f)*l*1.24+.19*v*cos(a)
 b.rotation.x=.065*v*sin(a)
 })
 }
 }
 if(flag('tail')||flag('cat')||flag('squid')||flag('sting')){
 for(let n=0;n<(flag('squid')?9:1);n++){
 const a=tau*n/9
 joint(body,'apéndice'+n,0,0,flag('squid')?0:-l*.77,g=>{
 const path=Array.from({length:17},(_,j)=>{
 const f=j/16
 if(flag('squid'))return [sin(a)*f*1.44,.067-h*Math.sin(f*2.27)+.14*sin(f*6+n)*f,cos(a)*f*1.44+.25*sin(f*7),.136*(1-f)+.008]
 if(flag('sting'))return [0,.47-.51*cos(f*3.59),-.49*sin(f*3.59),.097-f*.073]
 return [.22*sin(f*4),(.05-h*.53)*sin(f*3)+.024,-f*(.65+l*.57),w*.55*(1-f)+.005]
 })
 g.flow(path,skin)
 if(flag('sting'))thorn(g,path[16].slice(0,3),[0,.87,.41],[0,.69,.52],.093,light)
 if(flag('squid'))for(let i=4;i<16;i+=2)g.stone(path[i].slice(0,3),[.055,.084,.045],pale,0)
 },(b,t,v,p)=>{b.rotation.y=.22*sin(t*2+n);b.rotation.x=.084*sin(t*2+n)+p*(flag('sting')?.79:.17)})
 }
 }
 body.add(k.mesh())
 const size=new T.Box3().setFromObject(obj).getSize(new V()).toArray()
 obj.userData.profile={size,attack:'ataque',joints:bones.length+1,source:d.id}
 return {obj,strike,tick(t,pose=0){
 const v=pose===1?.58:pose===2?1:0,s=pose===3?Math.max(0,sin(4*t))**4:0,phase=t*(pose===2?9:5)
 body.position.y=h+.011*sin(2*t)+v*.026*sin(phase*2)+(flag('star')||flag('wings')?.075*sin(t*3):0)
 body.rotation.x=.12*s;body.position.z=.19*s;body.scale.x=1+.016*sin(t*2.8)
 for(let fn of bones)fn(t,v,s,phase)
 }}
}
