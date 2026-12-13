import * as T from '../vendor/three.module.js'
import {Kit,PI,tau,sin,cos,V,iron,gold,bone,oak,strap,dark,edge,gem,rust} from './taller.js'
import {gripFor} from '../src/data/grips.js'
import {makeWeapon,bowDraw,makeArrow} from '../src/weaponmodels.js'
export function previous(d){
 return makeWeapon(d.anchor,{[d.slot+'Id']:d.base})
}
const pair=[-1,1]
const jewels=[0xff7629,0x93f1ff,0xa7a0ff,0x83ffbd]
function grip(k,i,a,b,r,m,trim){
 k.flow([[0,a,0,r*.31],[0,a+.015,0,r*1.17],[0,a+.04,0,r],[0,b-.01,0,r],[0,b,0,r*.71]],m)
 const h=Math.min(b,.097)
 for(let s of [a+.018,-.073,h-.004,b-.025])k.ring([0,s,0],r,.0037,trim,'y')
 if(k.q){
 const spiral=Array.from({length:47},(_,j)=>[sin(j)*r,-.07+j*(h+.07)/46,cos(j)*r])
 k.cord(spiral,.002,i%2?strap:dark,4)
 }
}
// Largo, ancho, deriva, perfil de distales y silueta de la guarnición.
const blades=[
 [.62,.037,0,0,0],[.71,.025,.02,1,1],[.75,.056,0,2,2],[.86,.038,-.06,3,3],
 [.85,.032,.105,4,4],[.72,.05,.16,5,5],[1.04,.046,0,0,7],[.94,.027,0,1,4],
 [.76,.054,-.074,5,1],[.89,.039,.194,3,6],[1.2,.06,0,2,8],[.87,.044,.032,4,5],
 [.89,.032,-.032,2,7],[.94,.043,.07,6,6],[.98,.039,.121,5,0],[.84,.041,0,7,3],
 [.91,.055,-.05,8,2],[1.17,.064,.03,6,7],[1.06,.049,0,7,8],[1.29,.061,0,9,9]]
const knives=[[.24,.037,.019,2,0],[.41,.016,0,1,3],[.35,.025,0,0,1],[.28,.032,.056,3,2],[.32,.036,.088,5,4],[.34,.046,-.06,4,5],[.29,.039,.018,8,1],[.43,.021,-.016,6,8],[.38,.043,0,9,6],[.35,.031,0,7,9]]
function blade(k,profile,m,trim,bottom=.115,short=false){
 const [length,w,bend,cut,h]=profile,cols=8,rows=(cut===6||cut===8?32:12)+k.q*4
 const width=t=>w*Math.min(1,(1-t)*(cut===1?2:cut===2?10:5))*[
  1-.44*t,1-.75*t,.83+.4*t,1+.25*sin(PI*t),.55+.67*sin(t*PI)**4,.6+.65*t,1-.39*t,.96-.28*t,.86+.18*cos(t*PI*16),.6+.7*sin(t*PI*2.7)**2
 ][cut]
 const center=t=>bend*t*t+(cut===6?sin(PI*t*6)*w*.37:0)
 const point=(t,f,s)=>[center(t)+width(t)*f,bottom+length*t,s*.011*Math.min(1,(1-t)*6)*(Math.abs(f)>.83?(1-Math.abs(f))*4.3:Math.abs(f)<.21?.56:1)]
 for(const s of pair){
 for(const [a,b,mat] of [[-1,-.77,edge],[-.77,-.21,m],[-.21,.21,h>5?dark:iron],[.21,.77,m],[.77,1,edge]]){
 k.grid(2,rows,(u,t)=>point(t,a+(b-a)*u,s),mat,true)
 }
 if(h>1){
 const groove=Array.from({length:11},(_,j)=>point(.04+.066*j,0,s))
 k.cord(groove,.0022,trim)
 if(k.q)for(let j=1;j<6;j++){
 const [x,y,z]=point(.088*j,0,s)
 k.plate([[x-.006,y],[x,y+.016],[x+.006,y],[x,y-.016]],z,.0016,trim,.0003)
 }
 }
 }
 if(cut===7||cut===9)for(let s of pair)k.flow([[0,bottom,0,.026],[s*.049,bottom+.14,0,.019],[s*.067,bottom+length*.44,0,.001]],trim,5,true)
 if(h===-1)return
 for(let s of pair){
 const scale=short?.65:1
 const pts=([[0,0],[.04,.008],[.088,[-.012,.03,-.05,.014,-.01,-.044,.053,-.024,.031,.067][h]],[.118+(h%3)*.016,[-.013,.064,-.048,-.019,.032,-.109,.091,-.073,.003,.169][h]]]).map(([x,y],j)=>[scale*s*x,bottom+scale*y,0,[.024,.024,.014,h>2?.002:.014][j]])
 k.flow(pts,trim,6,true)
 if(h===3||h===5||h===8)k.cord([pts.at(-1).slice(0,3),[s*.071,bottom-.104,0],[s*.02,-.087,0]],.007,trim)
 }
 k.clasp(0,bottom,.019,short?.017:.028,h>4?gem:iron)
}
function haft(k,i,kind,m,t){
 const pole=kind==='asta',x=pole?1.18:.43+i*.024,y=x+.06
 grip(k,i,pole?-.58:-.18,y,.021,i<4?oak:strap,t)
 const at=(a,b)=>[a,y+b]
 if(pole){
 const count=[1,1,1,1,1,2,3,1,1,3,1,1][i]
 for(let j=0;j<count;j++){
 let s=j-(count-1)/2
 k.flow([[0,x,0,.029],[s*.076,y+.085,0,.018],[s*.09,y+.15,0,.017],[s*.096,y+.23,0,.001]],t)
 }
 if(count!==2)blade(k,[.25+.038*(i%5),[.023,.041,.018,.036,.053,.025,.026,.072,.054,.03,.044,.038][i],[0,.04,0,-.045,.075,0,0,0,-.12,0,.05,0][i],i%7,-1],m,t,y)
 if([4,8,10].includes(i))k.plate([at(0,-.08),at(-.12,-.16),at(-.072,.066),at(-.11,.16),at(0,.1)],0,.02,m)
 if(i===11)k.ring([0,y+.066,0],.095,.008,t)
 }else if(kind==='hacha'){
 const w=.153+.016*(i%4),beard=[.05,.04,.16,.08,.19,.115,.06,.225,.074,.105,.157,.18][i]
 for(let s of i>=6&&i!==8&&i!==9?pair:[1]){
 const shape=[[.005,-.05],[w*.5,-.05],[w*.77,-beard],[w,-beard-.024],[w*1.07,-.01],[w*.94,.102],[w*.7,.067],[.01,.035]].map(([a,b])=>at(a*s,b))
 k.plate(shape,0,.033,m,.007)
 k.plate([shape[3],shape[4],shape[5],at(w*.84*s,.064),at(w*.96*s,-.02)],0,.044,edge)
 k.cord([at(.02*s,-.02),at(w*.66*s,.02),at(w*.86*s,.064)].map(p=>[...p,.026]),.005,t)
 }
 if(i<6||i===8||i===9)k.flow([[0,y,0,.041],[-.077,y,0,.033],[-(i%2?.103:.178),y+.033,0,i%2?.039:.001]],dark,6)
 }else if([1,4,7,9].includes(i)){
 for(let s of pair){
 const r=i===4?.087:i===7?.058:.066
 k.flow([[0,y,0,.061],[s*.107,y,0,.047],[s*.135,y,0,r],[s*(i===7?.192:.151),y+.002,0,(s<0&&i!==4)?.003:r*.94]],m,i===1?4:8,true)
 }
 if(i===9)k.ring([0,y,0],.115,.009,gold)
 }else{
 const n=4+i%5
 for(let j=0;j<n;j++){
 const a=tau*j/n,w=.087+.012*(i%4)
 k.plate([at(0,-.146),at(w*.72,-.06),at(w,i===5?.04:-.024),at(w*.67,.061),at(.005,.102)],0,.016,m).rotateY(a)
 if(i%3===2)k.flow([[0,y,0,.029],[.067,y,0,.023],[w+.08,y+.01,0,0]],t,5).rotateY(a)
 }
 }
 k.ring([0,x-.045,0],.026,.006,t,'y')
 k.stone([0,y,.024],[.032,.04,.02],i>5?gem:t,0)
}
function focus(k,i,relic,m,t){
 const a=relic?i%4:Math.floor(i/5),mode=relic?i:i%5,light=[7,jewels[a]],h=relic?.52:.92+.064*(i%4)
 grip(k,i,relic?-.17:-.67,h,.024+(i%3)*.004,a===1?bone:a===2?iron:oak,t)
 const n=[3,5,4,6,8,9,2,7,10,5][mode]
 const r=(.092+.021*(i%4))*(relic?1.36:1)
 for(let s of pair){
 const path=[]
 for(let j=0;j<=18;j++){
 let f=j/18,b=f*PI*(a+1)
 path.push([s*(.035+.016*f)*sin(b),.083+f*(h-.083),s*.034*cos(b),.007+.005*f])
 }
 k.flow(path,t,5)
 }
 if(mode===0||mode===3||mode>=5)k.ring([0,h+r,0],r,.012,t,'z',mode===9?PI*1.6:tau)
 if(a===2||mode===2)k.ring([0,h+r,0],r*.85,.008,t,'x')
 for(let j=0;j<n;j++){
 let th=(j/(n-1)-.5)*(mode===0?2.45:mode===1?PI:tau*(n-1)/n)
 let x=r*sin(th),y=h+r-r*cos(th)
 const flare=mode===4?1.86:1.41+.38*sin(i+j*3)
 k.flow([[0,h-.05,0,.023],[x*.75,y,0,.017],[x,y+.028,.016*sin(j),.024],[x*flare,h+r-(r*cos(th))*flare+.09*(a===0),0,.0001]],j%2?m:t,5,true)
 }
 k.stone([0,h+r,0],[.052+.005*a,.086+.013*mode,.055],light,0)
 if(a===1||relic)for(let j of pair)k.stone([j*r*.65,h+r,.015],[.019,.063,.021],light,0)
 k.stone([0,relic?-.174:-.675,0],[.04,.056,.04],t,0)
}
const arcs=[[.5,.09,0,0],[.56,.15,.06,0],[.78,.11,-.028,0],[.67,.17,.052,0],[.61,.086,.14,0],[.63,.18,.12,1],[.82,.198,.17,1],[.56,.13,.025,3],[.58,.247,.155,0],[.73,.129,.07,2],[.75,.175,-.082,1],[.83,.24,.135,2],[.92,.17,.05,3],[.7,.1,.161,3],[.83,.146,.1,4],[.62,.24,.06,4],[.81,.238,.16,3],[.78,.186,.12,5]]
function bow(k,i,cross,m,t){
 const [h,bend,recurve,style]=arcs[cross?2*i:i],span=cross?h*.55:h
 if(cross){
 k.flow([[0,0,.35,.035],[0,0,.21,.048],[0,0,0,.027],[0,0,-.31,.044],[0,0,-.49,.018]],oak,6,true)
 k.cord([[0,-.12,.06],[0,0,0]],.026,strap)
 }
 k.cord([[0,-.111,0],[0,.111,0]],.019,strap)
 const ends=[]
 for(let s of pair){
 const path=[]
 for(let j=0;j<=14;j++){
 const f=j/14
 const y=s*(.084+f*(span-.084)),z=bend*f*f-recurve*sin(PI*f*1.48)+.02*sin(f*tau)*(style>=2)
 path.push([0,y,z,(.017-.011*f)*(1+.43*sin(PI*f)),.022-.014*f])
 }
 ends.push(new V(...path.at(-1)))
 k.flow(path,m)
 k.cord(path.map(([x,y,z,w])=>[w*.95,y,z]),.003,t)
 if(style>=2)k.flow(path.map(([x,y,z,w],j)=>[0,y,z+.058*sin(PI*j/14),w*.48]),t,5)
 if(style===4||style===5)k.ring(ends.at(-1).toArray(),.049,.009,t,'x')
 if(style===1||style===3||style===5)for(let j of [4,7,10]){
 const [,y,z]=path[j];k.flow([[0,y,z,.02],[0,y+s*.049,z-.04,.012],[0,y+s*.08,z-.045,0]],t,5)
 }
 k.ring([0,s*.088,0],.023,.005,t,'y')
 }
 const g=new T.Group(),body=k.mesh()
 const attr=body.geometry.attributes.position,rest=attr.array.slice()
 const cord=new T.Line(new T.BufferGeometry().setFromPoints([new V(),new V(),new V()]),new T.LineBasicMaterial({color:0xe6cf9d}))
 g.add(body,cord)
 const at=new V()
 function tension(draw,hand){
 const shift=draw*.096
 for(let j=0;j<attr.count;j++){
 let y=rest[3*j+1],f=Math.min(1,Math.max(0,(Math.abs(y)-.084)/(span-.084)))
 attr.setY(j,y*(1-.056*f*draw));attr.setZ(j,rest[3*j+2]+shift*f*f)
 }
 attr.needsUpdate=true
 const p=cord.geometry.attributes.position
 ends.forEach((v,j)=>p.setXYZ(j*2,v.x,v.y*(1-.056*draw),v.z+shift))
 if(hand&&draw>.02)at.copy(hand);else at.set(0,0,ends[0].z+.009+draw*.43)
 p.setXYZ(1,at.x,at.y,at.z);p.needsUpdate=true
 return at
 }
 g.userData.tension=tension;g.userData.bowGroup=body
 if(cross)g.rotation.z=PI/2
 tension(0);return g
}
export function stretch(g,draw,hand){
 if(!g.userData.tension)return bowDraw(g,draw,hand)
 return g.userData.tension(draw,hand?g.worldToLocal(hand.clone()):null)
}
function shield(k,i,m,t){
 const [n,w,h,tip,petal]=[[28,.245,.245,0,0],[20,.197,.197,0,0],[8,.29,.29,0,0],[8,.254,.49,0,0],[10,.241,.38,.55,0],[6,.276,.39,.45,0],[4,.34,.45,0,0],[20,.23,.332,.52,3],[10,.286,.55,.09,0],[30,.281,.33,0,5],[6,.33,.31,0,0],[12,.246,.43,.69,0],[32,.322,.322,0,8],[22,.24,.412,.67,0],[8,.285,.45,.28,4],[5,.283,.41,.62,0],[10,.315,.51,.29,5],[12,.264,.394,.57,6],[32,.321,.37,0,8],[12,.32,.54,.27,6]][i]
 const pts=Array.from({length:n},(_,j)=>{
 const a=tau*j/n+(n===4?PI/4:0),f=petal?1+.124*cos(a*petal):1
 const shape=x=>n===8||n===4?Math.sign(x)*Math.abs(x)**.48:x
 return [w*f*shape(sin(a))*(1-tip*Math.max(0,-cos(a))),h*f*shape(cos(a))-.061*tip]
 })
 k.plate(pts,0,.036,i<5?oak:m,.009)
 for(let a of [1,.87])k.cord([...pts,pts[0]].map(([x,y])=>[x*a,y*a,.021]),a===1?.013:.004,t)
 for(let j=0;j<n;j+=(n>=20?2:1)){
 const [x,y]=pts[j];k.stone([x*.938,y*.938,.024],[.008,.008,.006],t,0)
 if(i%3!==0||j%3===0)k.flow([[0,0,.022,.021],[x*.57,y*.57,.026,.012],[x*.86,y*.86,.02,.002]],i%2?t:dark,5)
 }
 k.clasp(0,0,.042,.058+.007*(i%5),i>=12?gem:t)
 for(const s of pair){
 const x=s*w*.33
 k.cord([[x,-.115,-.018],[x,-.072,-.084],[x,.071,-.084],[x,.115,-.018]],.016,strap)
 k.buckle(x,.103,-.026,.019)
 }
 k.cord([[-.097,0,-.08],[.097,0,-.08]],.014,dark)
}
export function forge(d,q=1,held=false){
 const {category:c,i}=d,k=new Kit(q),t=i<2?iron:i%4===2?edge:gold
 const m=[iron,edge,bone,dark,[0,0x406566],rust][i%6]
 if(c==='arco'||c==='ballesta')return bow(k,i,c==='ballesta',i<4?oak:m,t)
 if(c==='escudo')shield(k,i,m,t)
 else if(c==='baston'||c==='reliquia')focus(k,i,c==='reliquia',m,t)
 else if(c==='espada'||c==='daga'){
 const short=c==='daga',a=short?-.085:gripFor(d.base).off?-.33:-.145
 grip(k,i,a,.123,short?.016:.019,strap,t)
 k.stone([0,a,0],[.03,.035+.006*(i%4),.026],t,i%2)
 blade(k,(short?knives:blades)[i],m,t,.112,short)
 }else haft(k,i,c,m,t)
 const obj=k.mesh()
 if(held&&c!=='escudo')obj.rotation.x=-PI/2
 return obj
}
export function arrowFor(w){const a=makeArrow(1);w.add(a);a.visible=false;return a}
